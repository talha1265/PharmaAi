import { NextRequest, NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { adminUsers } from "@/db/schema";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { jsonError, requireAdminApi } from "@/lib/api-helpers";
import { NO_STORE_HEADERS } from "@/lib/request-security";

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminApi(req);
  if (!auth.ok) return auth.response;

  let body: { name?: string; email?: string };
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

  if (!name || !email || !email.includes("@") || email.length > 160) {
    return jsonError("Valid admin name and email address are required.", 400);
  }

  const db = getDb();
  const duplicate = await db
    .select({ id: adminUsers.id })
    .from(adminUsers)
    .where(
      and(eq(adminUsers.email, email), ne(adminUsers.id, auth.session.userId))
    )
    .limit(1);

  if (duplicate.length > 0) {
    return jsonError("Another admin account already uses this email.", 409);
  }

  const [updated] = await db
    .update(adminUsers)
    .set({ name, email })
    .where(eq(adminUsers.id, auth.session.userId))
    .returning({
      id: adminUsers.id,
      name: adminUsers.name,
      email: adminUsers.email,
      role: adminUsers.role,
    });

  if (!updated) {
    return jsonError("Admin user not found.", 404);
  }

  const newToken = await createSessionToken(
    {
      userId: updated.id,
      email: updated.email,
      name: updated.name,
      role: updated.role,
      sv: auth.session.sv,
    },
    "12h"
  );

  const res = NextResponse.json(
    {
      ok: true,
      admin: {
        userId: updated.id,
        name: updated.name,
        email: updated.email,
        role: updated.role,
      },
    },
    { headers: NO_STORE_HEADERS }
  );

  res.cookies.set(SESSION_COOKIE_NAME, newToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });

  return res;
}
