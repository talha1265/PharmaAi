import { NextRequest, NextResponse } from "next/server";
import { getDb, isDatabaseConfigured } from "@/db";
import { stores } from "@/db/schema";
import {
  getVerifiedAdminSession,
  type AdminSessionPayload,
} from "@/lib/auth";
import {
  NO_STORE_HEADERS,
  verifySameOriginRequest,
} from "@/lib/request-security";

export function jsonError(message: string, status = 400) {
  return NextResponse.json(
    { error: message },
    { status, headers: NO_STORE_HEADERS }
  );
}

export async function requireAdminApi(req?: NextRequest): Promise<
  | { ok: true; session: AdminSessionPayload }
  | { ok: false; response: NextResponse }
> {
  if (req && req.method !== "GET" && req.method !== "HEAD") {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return {
        ok: false,
        response: jsonError(originCheck.reason || "Forbidden origin.", 403),
      };
    }
  }

  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      response: jsonError("Database is not configured.", 503),
    };
  }

  const session = await getVerifiedAdminSession();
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
