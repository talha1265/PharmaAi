import { NextResponse } from "next/server";
import { count } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { stores } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { jsonError, requireAdminApi } from "@/lib/api-helpers";
import { revalidatePortalCache } from "@/lib/store-data";

export async function POST() {
  if (!isDatabaseConfigured()) {
    return jsonError("DATABASE_URL is not configured.", 503);
  }

  try {
    const db = getDb();
    const [{ value }] = await db.select({ value: count() }).from(stores);

    // If already seeded, require admin authentication
    if (value > 0) {
      const auth = await requireAdminApi();
      if (!auth.ok) return auth.response;
      return NextResponse.json({
        seeded: false,
        message: "Store is already initialized.",
      });
    }

    const result = await ensureSeeded();
    revalidatePortalCache();
    return NextResponse.json(result);
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Initialization failed.",
      500
    );
  }
}
