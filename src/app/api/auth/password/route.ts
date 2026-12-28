import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { adminUsers } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { jsonError, requireAdminApi } from "@/lib/api-helpers";

export async function POST(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  let body: { currentPassword?: string; newPassword?: string };
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  const currentPassword = body.currentPassword ?? "";
  const newPassword = body.newPassword ?? "";

  if (!currentPassword || newPassword.length < 8) {
    return jsonError(
      "Current password and a new password (min 8 characters) are required.",
      400
    );
  }

  const db = getDb();
  const [user] = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.id, auth.session.userId))
    .limit(1);

  if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
    return jsonError("Current password is incorrect.", 400);
  }

  await db
    .update(adminUsers)
    .set({ passwordHash: hashPassword(newPassword) })
    .where(eq(adminUsers.id, user.id));

  return NextResponse.json({ ok: true, message: "Password updated successfully." });
}
