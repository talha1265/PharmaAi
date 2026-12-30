import { NextResponse } from "next/server";
import { count, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { medicines, stockAuditLogs, stores } from "@/db/schema";
import { getPrimaryStore, jsonError, requireAdminApi } from "@/lib/api-helpers";
import { revalidatePortalCache } from "@/lib/store-data";

export async function POST() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const store = await getPrimaryStore();
  if (!store) return jsonError("Store not initialized.", 404);

  const db = getDb();
  const now = new Date();

  await db
    .update(medicines)
    .set({ lastVerifiedAt: now })
    .where(eq(medicines.storeId, store.id));

  await db
    .update(stores)
    .set({ lastStockSyncedAt: now, updatedAt: now })
    .where(eq(stores.id, store.id));

  const [{ value: totalItems }] = await db
    .select({ value: count() })
    .from(medicines)
    .where(eq(medicines.storeId, store.id));

  await db.insert(stockAuditLogs).values({
    storeId: store.id,
    actionType: "weekly_verification",
    summary: `Weekly FSDA stock ledger verified & timestamped (${totalItems} active items)`,
    totalItems,
    performedBy: auth.session.email,
  });

  revalidatePortalCache();
  return NextResponse.json({
    ok: true,
    lastStockSyncedAt: now.toISOString(),
    totalItems,
  });
}
