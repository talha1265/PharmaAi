import { NextResponse } from "next/server";
import { getDb, isDatabaseConfigured } from "@/db";
import { stores } from "@/db/schema";
import { getAdminSession, type AdminSessionPayload } from "@/lib/auth";

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function requireAdminApi(): Promise<
  | { ok: true; session: AdminSessionPayload }
  | { ok: false; response: NextResponse }
> {
  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      response: jsonError("Database is not configured.", 503),
    };
  }
  const session = await getAdminSession();
  if (!session) {
    return {
      ok: false,
      response: jsonError("Unauthorized. Please sign in as store admin.", 401),
    };
  }
  return { ok: true, session };
}

export async function getPrimaryStore() {
  const db = getDb();
  const [store] = await db.select().from(stores).limit(1);
  return store ?? null;
}
