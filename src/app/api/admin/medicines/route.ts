import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { medicines, stockAuditLogs, stores } from "@/db/schema";
import { getPrimaryStore, jsonError, requireAdminApi } from "@/lib/api-helpers";
import { deriveStockStatus } from "@/lib/compliance";
import { revalidatePortalCache } from "@/lib/store-data";

function parsePrice(val: unknown): string {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n) || n < 0) return "0.00";
  return n.toFixed(2);
}

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const store = await getPrimaryStore();
  if (!store) return jsonError("Store not initialized.", 404);

  const db = getDb();
  const rows = await db
    .select()
    .from(medicines)
    .where(eq(medicines.storeId, store.id))
    .orderBy(medicines.brandName);

  return NextResponse.json({ medicines: rows });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const store = await getPrimaryStore();
  if (!store) return jsonError("Store not initialized.", 404);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  const brandName = String(body.brandName ?? "").trim();
  const genericSalt = String(body.genericSalt ?? "").trim();
  const manufacturer = String(body.manufacturer ?? "").trim();

  if (!brandName || !genericSalt || !manufacturer) {
    return jsonError("Brand name, generic salt, and manufacturer are required.", 400);
  }

  const stockQty = Math.max(0, Math.floor(Number(body.stockQty ?? 0)));
  const stockStatus =
    typeof body.stockStatus === "string" &&
    ["in_stock", "low_stock", "out_of_stock"].includes(body.stockStatus)
      ? body.stockStatus
      : deriveStockStatus(stockQty);

  const now = new Date();
  const db = getDb();
  const [created] = await db
    .insert(medicines)
    .values({
      storeId: store.id,
      brandName,
      genericSalt,
      manufacturer,
      category: String(body.category ?? "General").trim() || "General",
      dosageForm: String(body.dosageForm ?? "Tablet").trim() || "Tablet",
      packSize: String(body.packSize ?? "Strip of 10").trim() || "Strip of 10",
      batchNumber: String(body.batchNumber ?? "").trim(),
      expiryMonth: String(body.expiryMonth ?? "").trim(),
      stockQty,
      stockUnit: String(body.stockUnit ?? "Strips").trim() || "Strips",
      stockStatus,
      ptr: parsePrice(body.ptr),
      ptc: parsePrice(body.ptc),
      mrp: parsePrice(body.mrp),
      scheduleType: String(body.scheduleType ?? "Schedule H").trim() || "Schedule H",
      isActive: true,
      lastVerifiedAt: now,
      updatedAt: now,
    })
    .returning();

  await db
    .update(stores)
    .set({ lastStockSyncedAt: now, updatedAt: now })
    .where(eq(stores.id, store.id));

  await db.insert(stockAuditLogs).values({
    storeId: store.id,
    actionType: "manual_update",
    summary: `Added medicine "${brandName}" (Qty: ${stockQty} ${created.stockUnit})`,
    totalItems: 1,
    performedBy: auth.session.email,
  });

  revalidatePortalCache();
  return NextResponse.json({ medicine: created }, { status: 201 });
}
