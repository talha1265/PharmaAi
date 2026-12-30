import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { medicines, stockAuditLogs, stores } from "@/db/schema";
import { getPrimaryStore, jsonError, requireAdminApi } from "@/lib/api-helpers";
import { deriveStockStatus } from "@/lib/compliance";
import { revalidatePortalCache } from "@/lib/store-data";

function parsePrice(val: unknown, fallback: string): string {
  if (val === undefined || val === null || val === "") return fallback;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return n.toFixed(2);
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const store = await getPrimaryStore();
  if (!store) return jsonError("Store not initialized.", 404);

  const { id } = await context.params;
  const medId = Number(id);
  if (!Number.isInteger(medId) || medId <= 0) {
    return jsonError("Invalid medicine ID.", 400);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  const db = getDb();
  const [existing] = await db
    .select()
    .from(medicines)
    .where(and(eq(medicines.id, medId), eq(medicines.storeId, store.id)))
    .limit(1);

  if (!existing) return jsonError("Medicine not found.", 404);

  const str = (key: string, fallback: string) =>
    typeof body[key] === "string" ? body[key].trim() : fallback;

  const nextQty =
    body.stockQty !== undefined
      ? Math.max(0, Math.floor(Number(body.stockQty)))
      : existing.stockQty;

  const nextStatus =
    typeof body.stockStatus === "string" &&
    ["in_stock", "low_stock", "out_of_stock"].includes(body.stockStatus)
      ? body.stockStatus
      : deriveStockStatus(nextQty);

  const now = new Date();
  const [updated] = await db
    .update(medicines)
    .set({
      brandName: str("brandName", existing.brandName),
      genericSalt: str("genericSalt", existing.genericSalt),
      manufacturer: str("manufacturer", existing.manufacturer),
      category: str("category", existing.category),
      dosageForm: str("dosageForm", existing.dosageForm),
      packSize: str("packSize", existing.packSize),
      batchNumber: str("batchNumber", existing.batchNumber ?? ""),
      expiryMonth: str("expiryMonth", existing.expiryMonth ?? ""),
      stockQty: nextQty,
      stockUnit: str("stockUnit", existing.stockUnit),
      stockStatus: nextStatus,
      ptr: parsePrice(body.ptr, existing.ptr ?? "0.00"),
      ptc: parsePrice(body.ptc, existing.ptc ?? "0.00"),
      mrp: parsePrice(body.mrp, existing.mrp),
      scheduleType: str("scheduleType", existing.scheduleType),
      lastVerifiedAt: now,
      updatedAt: now,
    })
    .where(eq(medicines.id, existing.id))
    .returning();

  await db
    .update(stores)
    .set({ lastStockSyncedAt: now, updatedAt: now })
    .where(eq(stores.id, store.id));

  await db.insert(stockAuditLogs).values({
    storeId: store.id,
    actionType: "manual_update",
    summary: `Updated "${updated.brandName}" (Qty: ${updated.stockQty} ${updated.stockUnit}, MRP: ₹${updated.mrp})`,
    totalItems: 1,
    performedBy: auth.session.email,
  });

  revalidatePortalCache();
  return NextResponse.json({ medicine: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const store = await getPrimaryStore();
  if (!store) return jsonError("Store not initialized.", 404);

  const { id } = await context.params;
  const medId = Number(id);
  if (!Number.isInteger(medId) || medId <= 0) {
    return jsonError("Invalid medicine ID.", 400);
  }

  const db = getDb();
  const [deleted] = await db
    .delete(medicines)
    .where(and(eq(medicines.id, medId), eq(medicines.storeId, store.id)))
    .returning();

  if (!deleted) return jsonError("Medicine not found.", 404);

  const now = new Date();
  await db
    .update(stores)
    .set({ lastStockSyncedAt: now, updatedAt: now })
    .where(eq(stores.id, store.id));

  await db.insert(stockAuditLogs).values({
    storeId: store.id,
    actionType: "manual_update",
    summary: `Removed medicine "${deleted.brandName}" from stock register`,
    totalItems: 1,
    performedBy: auth.session.email,
  });

  revalidatePortalCache();
  return NextResponse.json({ ok: true });
}
