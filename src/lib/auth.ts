import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import crypto from "crypto";
import { eq, sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { adminUsers } from "@/db/schema";

export const SESSION_COOKIE_NAME = "fsda_admin_session";
const JWT_ISSUER = "pharmaai-admin";
const JWT_AUDIENCE = "pharmaai-portal";
const DUMMY_SCRYPT_SALT = "0123456789abcdef0123456789abcdef";

const globalForAuth = globalThis as typeof globalThis & {
  __ephemeralSessionSecret?: string;
  __adminSecurityColsReady?: boolean;
};

export interface AdminSessionPayload {
  userId: number;
  email: string;
  name: string;
  role: string;
  sv?: string;
}

function getSecretKey(): Uint8Array {
  const configured = process.env.SESSION_SECRET?.trim() ?? "";
  const isPlaceholder =
    configured.length < 32 ||
    configured.includes("replace-with-a-64-char") ||
    configured.includes("local-dev-secret");

  if (!isPlaceholder) {
    return new TextEncoder().encode(configured);
  }

  // Derive a non-public key when SESSION_SECRET isn't explicitly configured
  const dbSeed = process.env.DATABASE_URL?.trim();
  if (dbSeed) {
    const derived = crypto
      .createHmac("sha256", "pharmaai-fsda-session-kdf-v2")
      .update(dbSeed)
      .digest("hex");
    return new TextEncoder().encode(derived);
  }

  if (!globalForAuth.__ephemeralSessionSecret) {
    globalForAuth.__ephemeralSessionSecret = crypto
      .randomBytes(32)
      .toString("hex");
  }
  return new TextEncoder().encode(globalForAuth.__ephemeralSessionSecret);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

/**
 * Equalizes login response latency when an unknown email is submitted.
 */
export function simulateDummyPasswordCheck(password: string): void {
  crypto.scryptSync(password || "dummy", DUMMY_SCRYPT_SALT, 64);
}

/**
 * Short hash fingerprint used to immediately invalidate old JWT cookies
 * whenever the admin updates their password.
 */
export function computeSessionVersion(passwordHash: string): string {
  return crypto
    .createHash("sha256")
    .update(passwordHash)
    .digest("hex")
    .slice(0, 16);
}

export function validateAdminPasswordStrength(password: string): {
  valid: boolean;
  reason?: string;
} {
  if (password.length < 10) {
    return {
      valid: false,
      reason: "Password must be at least 10 characters long.",
    };
  }
  if (password.length > 128) {
    return {
      valid: false,
      reason: "Password must be 128 characters or fewer.",
    };
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password)) {
    return {
      valid: false,
      reason: "Password must include both uppercase and lowercase letters.",
    };
  }
  if (!/\d/.test(password)) {
    return {
      valid: false,
      reason: "Password must include at least one number.",
    };
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return {
      valid: false,
      reason: "Password must include at least one special character (e.g. @, #, !).",
    };
  }
  return { valid: true };
}

export async function createSessionToken(
  payload: AdminSessionPayload,
  expirationTime = "12h"
): Promise<string> {
  return new SignJWT({
    userId: payload.userId,
    email: payload.email,
    name: payload.name,
    role: payload.role,
    ...(payload.sv ? { sv: payload.sv } : {}),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setJti(crypto.randomUUID())
    .setIssuedAt()
    .setExpirationTime(expirationTime)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<AdminSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });
    if (
      typeof payload.userId === "number" &&
      typeof payload.email === "string" &&
      typeof payload.name === "string" &&
      typeof payload.role === "string"
    ) {
      return {
        userId: payload.userId,
        email: payload.email,
        name: payload.name,
        role: payload.role,
        sv: typeof payload.sv === "string" ? payload.sv : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function ensureAdminSecurityColumns(): Promise<void> {
  if (globalForAuth.__adminSecurityColsReady) return;
  const db = getDb();
  await db.execute(
    sql`ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS failed_attempts integer NOT NULL DEFAULT 0`
  );
  await db.execute(
    sql`ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS locked_until timestamp`
  );
  globalForAuth.__adminSecurityColsReady = true;
}

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

/**
 * Verifies both JWT signature and live database session version so password
 * rotations or account changes immediately revoke all stale cookies.
 */
export async function getVerifiedAdminSession(): Promise<AdminSessionPayload | null> {
  const session = await getAdminSession();
  if (!session || !isDatabaseConfigured()) return null;

  try {
    const db = getDb();
    const [user] = await db
      .select({
        id: adminUsers.id,
        email: adminUsers.email,
        name: adminUsers.name,
        role: adminUsers.role,
        passwordHash: adminUsers.passwordHash,
      })
      .from(adminUsers)
      .where(eq(adminUsers.id, session.userId))
      .limit(1);

    if (!user) return null;
    if (
      !session.sv ||
      session.sv !== computeSessionVersion(user.passwordHash)
    ) {
      return null;
    }

    return {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      sv: session.sv,
    };
  } catch {
    return null;
  }
}
