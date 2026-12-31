import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { adminUsers } from "@/db/schema";
import {
  computeSessionVersion,
  createSessionToken,
  ensureAdminSecurityColumns,
  hashPassword,
  SESSION_COOKIE_NAME,
  validateAdminPasswordStrength,
  verifyPassword,
} from "@/lib/auth";
import { jsonError, requireAdminApi } from "@/lib/api-helpers";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";
import { extractClientIp, NO_STORE_HEADERS } from "@/lib/request-security";

export async function POST(req: NextRequest) {
  const auth = await requireAdminApi(req);
  if (!auth.ok) return auth.response;

  const limitKey = `pw:${auth.session.userId}:${extractClientIp(req)}`;
  const limit = checkRateLimit(limitKey, 5, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many password attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minute(s).`,
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(limit.retryAfterSeconds),
        },
      }
    );
  }

  let body: { currentPassword?: string; newPassword?: string };
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  const currentPassword = body.currentPassword ?? "";
  const newPassword = body.newPassword ?? "";

  if (!currentPassword) {
    return jsonError("Current password is required.", 400);
  }

  const strength = validateAdminPasswordStrength(newPassword);
  if (!strength.valid) {
    return jsonError(strength.reason || "New password is too weak.", 400);
  }

  if (currentPassword === newPassword) {
    return jsonError(
      "New password must be different from your current password.",
      400
    );
  }

  await ensureAdminSecurityColumns();
  const db = getDb();
  const [user] = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.id, auth.session.userId))
    .limit(1);

  if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
    return jsonError("Current password is incorrect.", 400);
  }

  resetRateLimit(limitKey);

  const newHash = hashPassword(newPassword);
  await db
    .update(adminUsers)
    .set({
      passwordHash: newHash,
      failedAttempts: 0,
      lockedUntil: null,
    })
    .where(eq(adminUsers.id, user.id));

  // Rotate session cookie with new password fingerprint so all other devices log out
  const rotatedToken = await createSessionToken(
    {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      sv: computeSessionVersion(newHash),
    },
    "12h"
  );

  const response = NextResponse.json(
    {
      ok: true,
      message:
        "Password updated and all other active admin sessions were signed out.",
    },
    { headers: NO_STORE_HEADERS }
  );

  response.cookies.set(SESSION_COOKIE_NAME, rotatedToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });

  return response;
}
