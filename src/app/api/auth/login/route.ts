import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { adminUsers } from "@/db/schema";
import {
  computeSessionVersion,
  createSessionToken,
  ensureAdminSecurityColumns,
  SESSION_COOKIE_NAME,
  simulateDummyPasswordCheck,
  verifyPassword,
} from "@/lib/auth";
import { jsonError } from "@/lib/api-helpers";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";
import {
  extractClientIp,
  NO_STORE_HEADERS,
  verifySameOriginRequest,
} from "@/lib/request-security";

const MAX_ACCOUNT_FAILURES = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  const originCheck = verifySameOriginRequest(req);
  if (!originCheck.ok) {
    return jsonError(originCheck.reason || "Cross-site sign-in blocked.", 403);
  }

  if (!isDatabaseConfigured()) {
    return jsonError(
      "Neon DATABASE_URL is not configured yet in .env.local.",
      503
    );
  }

  let body: { email?: string; password?: string; rememberMe?: boolean };
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON request body.", 400);
  }

  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";
  const rememberMe = Boolean(body.rememberMe);

  if (!email || !password || email.length > 160 || password.length > 128) {
    return jsonError("Email and password are required.", 400);
  }

  const ip = extractClientIp(req);
  const ipKey = `login:ip:${ip}`;
  const acctKey = `login:acct:${ip}:${email}`;

  // Global IP spray guard + targeted account throttle
  const ipLimit = checkRateLimit(ipKey, 15, LOCKOUT_WINDOW_MS);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      {
        error: `Too many sign-in attempts from this network. Please wait ${Math.ceil(ipLimit.retryAfterSeconds / 60)} minute(s).`,
        retryAfterSeconds: ipLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(ipLimit.retryAfterSeconds),
        },
      }
    );
  }

  const acctLimit = checkRateLimit(acctKey, MAX_ACCOUNT_FAILURES, LOCKOUT_WINDOW_MS);
  if (!acctLimit.allowed) {
    return NextResponse.json(
      {
        error: `Too many failed attempts for this account. Please wait ${Math.ceil(acctLimit.retryAfterSeconds / 60)} minute(s).`,
        retryAfterSeconds: acctLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(acctLimit.retryAfterSeconds),
        },
      }
    );
  }

  try {
    await ensureAdminSecurityColumns();
    const db = getDb();
    const [user] = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.email, email))
      .limit(1);

    if (!user) {
      // Constant-time mitigation against email enumeration
      simulateDummyPasswordCheck(password);
      return jsonError("Invalid email or password.", 401);
    }

    const now = new Date();
    if (user.lockedUntil && user.lockedUntil > now) {
      const retrySec = Math.max(
        1,
        Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 1000)
      );
      return NextResponse.json(
        {
          error: `Account temporarily locked after ${MAX_ACCOUNT_FAILURES} failed attempts. Try again in ${Math.ceil(retrySec / 60)} minute(s).`,
          retryAfterSeconds: retrySec,
        },
        {
          status: 429,
          headers: {
            ...NO_STORE_HEADERS,
            "Retry-After": String(retrySec),
          },
        }
      );
    }

    if (!verifyPassword(password, user.passwordHash)) {
      const nextFailures =
        user.lockedUntil && user.lockedUntil <= now
          ? 1
          : (user.failedAttempts ?? 0) + 1;
      const shouldLock = nextFailures >= MAX_ACCOUNT_FAILURES;

      await db
        .update(adminUsers)
        .set({
          failedAttempts: shouldLock ? MAX_ACCOUNT_FAILURES : nextFailures,
          lockedUntil: shouldLock
            ? new Date(now.getTime() + LOCKOUT_WINDOW_MS)
            : null,
        })
        .where(eq(adminUsers.id, user.id));

      if (shouldLock) {
        return NextResponse.json(
          {
            error: `Account locked for 15 minutes after ${MAX_ACCOUNT_FAILURES} incorrect password attempts.`,
            retryAfterSeconds: Math.ceil(LOCKOUT_WINDOW_MS / 1000),
          },
          {
            status: 429,
            headers: {
              ...NO_STORE_HEADERS,
              "Retry-After": String(Math.ceil(LOCKOUT_WINDOW_MS / 1000)),
            },
          }
        );
      }

      const remainingAttempts = MAX_ACCOUNT_FAILURES - nextFailures;
      return jsonError(
        remainingAttempts <= 2
          ? `Invalid email or password. ${remainingAttempts} attempt(s) remaining before 15-minute lockout.`
          : "Invalid email or password.",
        401
      );
    }

    resetRateLimit(acctKey);
    resetRateLimit(ipKey);

    await db
      .update(adminUsers)
      .set({
        failedAttempts: 0,
        lockedUntil: null,
        lastLoginAt: now,
      })
      .where(eq(adminUsers.id, user.id));

    const sv = computeSessionVersion(user.passwordHash);
    const maxAgeSeconds = rememberMe ? 60 * 60 * 24 * 7 : 60 * 60 * 12;
    const token = await createSessionToken(
      {
        userId: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        sv,
      },
      rememberMe ? "7d" : "12h"
    );

    const response = NextResponse.json(
      {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      },
      { headers: NO_STORE_HEADERS }
    );

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: maxAgeSeconds,
    });

    return response;
  } catch (err) {
    return jsonError(
      err instanceof Error
        ? `Database error: ${err.message}`
        : "Authentication failed.",
      500
    );
  }
}
