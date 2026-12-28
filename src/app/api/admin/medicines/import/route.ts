import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { medicines, stockAuditLogs, stores } from "@/db/schema";
import { getPrimaryStore, jsonError, requireAdminApi } from "@/lib/api-helpers";
import { deriveStockStatus } from "@/lib/compliance";

interface ImportRow {
  brandName: string;
  genericSalt: string;
  manufacturer: string;
  category?: string;
  dosageForm?: string;
  packSize?: string;
  batchNumber?: string;
  expiryMonth?: string;
  stockQty?: number;
  stockUnit?: string;
  ptr?: string | number;
  ptc?: string | number;
  mrp?: string | number;
  scheduleType?: string;
}

function parsePrice(val: unknown): string {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n) || n < 0) return "0.00";
  return n.toFixed(2);
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const store = await getPrimaryStore();
  if (!store) return jsonError("Store not initialized.", 404);

  let body: { rows?: ImportRow[]; replaceExisting?: boolean };
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  const rows = Array.isArray(body.rows) ? body.rows : [];
  if (rows.length === 0) {
    return jsonError("No medicine rows provided for import.", 400);
  }
  if (rows.length > 2000) {
    return jsonError("Maximum 2,000 rows per batch import.", 400);
  }

  const now = new Date();
  const validRows = rows
    .filter(
      (r) =>
        r &&
        typeof r.brandName === "string" &&
        r.brandName.trim() &&
        typeof r.genericSalt === "string" &&
        r.genericSalt.trim() &&
        typeof r.manufacturer === "string" &&
        r.manufacturer.trim()
    )
    .map((r) => {
      const qty = Math.max(0, Math.floor(Number(r.stockQty ?? 0)));
      return {
        storeId: store.id,
        brandName: r.brandName.trim(),
        genericSalt: r.genericSalt.trim(),
        manufacturer: r.manufacturer.trim(),
        category: String(r.category ?? "General").trim() || "General",
        dosageForm: String(r.dosageForm ?? "Tablet").trim() || "Tablet",
        packSize: String(r.packSize ?? "Strip of 10").trim() || "Strip of 10",
        batchNumber: String(r.batchNumber ?? "").trim(),
        expiryMonth: String(r.expiryMonth ?? "").trim(),
        stockQty: qty,
        stockUnit: String(r.stockUnit ?? "Strips").trim() || "Strips",
        stockStatus: deriveStockStatus(qty),
        ptr: parsePrice(r.ptr),
        ptc: parsePrice(r.ptc),
        mrp: parsePrice(r.mrp),
        scheduleType: String(r.scheduleType ?? "Schedule H").trim() || "Schedule H",
        isActive: true,
        lastVerifiedAt: now,
        updatedAt: now,
      };
    });

  if (validRows.length === 0) {
    return jsonError(
      "No valid rows found. Each row requires Brand Name, Generic Salt, and Manufacturer.",
      400
    );
  }

  const db = getDb();

  if (body.replaceExisting) {
    await db.delete(medicines).where(eq(medicines.storeId, store.id));
  }

  await db.insert(medicines).values(validRows);

  await db
    .update(stores)
    .set({ lastStockSyncedAt: now, updatedAt: now })
    .where(eq(stores.id, store.id));

  await db.insert(stockAuditLogs).values({
    storeId: store.id,
    actionType: "csv_import",
    summary: `${body.replaceExisting ? "Replaced" : "Imported"} ${validRows.length} medicines via CSV bulk upload`,
    totalItems: validRows.length,
    performedBy: auth.session.email,
  });

  return NextResponse.json({
    importedCount: validRows.length,
    skippedCount: rows.length - validRows.length,
  });
}
