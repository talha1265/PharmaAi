import { NextRequest, NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { drugLicenses, medicines, stockAuditLogs, stores } from "@/db/schema";
import { getPrimaryStore, jsonError, requireAdminApi } from "@/lib/api-helpers";
import {
  deriveStockStatus,
  isScheduleCoveredByLicenses,
  normalizeScheduleType,
} from "@/lib/compliance";
import { revalidatePortalCache } from "@/lib/store-data";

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

type ImportMode = "upsert" | "replace" | "append";

function parsePrice(val: unknown): string {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n) || n < 0) return "0.00";
  return n.toFixed(2);
}

function makeKey(brandName: string, genericSalt: string): string {
  return `${brandName.trim().toLowerCase()}||${genericSalt.trim().toLowerCase()}`;
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const store = await getPrimaryStore();
  if (!store) return jsonError("Store not initialized.", 404);

  let body: {
    rows?: ImportRow[];
    replaceExisting?: boolean;
    mode?: ImportMode;
    zeroMissing?: boolean;
    strictLicenseCheck?: boolean;
  };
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

  const mode: ImportMode =
    body.mode === "replace" || body.mode === "append" || body.mode === "upsert"
      ? body.mode
      : body.replaceExisting
        ? "replace"
        : "upsert";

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
        scheduleType: normalizeScheduleType(r.scheduleType),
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
  const storeLicenses = await db
    .select()
    .from(drugLicenses)
    .where(eq(drugLicenses.storeId, store.id));

  // Check drug schedule coverage against active licenses
  const warningMap = new Map<
    string,
    { scheduleType: string; count: number; requiredForms: string[] }
  >();
  for (const row of validRows) {
    const coverage = isScheduleCoveredByLicenses(
      row.scheduleType,
      storeLicenses
    );
    if (!coverage.covered) {
      const existing = warningMap.get(row.scheduleType);
      if (existing) {
        existing.count += 1;
      } else {
        warningMap.set(row.scheduleType, {
          scheduleType: row.scheduleType,
          count: 1,
          requiredForms: coverage.requiredForms,
        });
      }
    }
  }
  const licenseWarnings = Array.from(warningMap.values());

  if (body.strictLicenseCheck && licenseWarnings.length > 0) {
    const details = licenseWarnings
      .map(
        (w) =>
          `${w.scheduleType} (${w.count} item${w.count > 1 ? "s" : ""}, needs ${w.requiredForms.join(" / ")})`
      )
      .join("; ");
    return jsonError(
      `Import blocked by license check: missing active license for ${details}. Add the required license first or disable strict check.`,
      400
    );
  }

  let updatedCount = 0;
  let createdCount = 0;
  let zeroedCount = 0;

  if (mode === "replace") {
    await db.delete(medicines).where(eq(medicines.storeId, store.id));
    await db.insert(medicines).values(validRows);
    createdCount = validRows.length;
  } else if (mode === "append") {
    await db.insert(medicines).values(validRows);
    createdCount = validRows.length;
  } else {
    // Upsert mode: update existing matching medicines, insert new ones
    const existingRows = await db
      .select()
      .from(medicines)
      .where(eq(medicines.storeId, store.id));

    const existingByKey = new Map<string, (typeof existingRows)[number]>();
    const existingByBrand = new Map<string, (typeof existingRows)[number]>();
    for (const ex of existingRows) {
      existingByKey.set(makeKey(ex.brandName, ex.genericSalt), ex);
      const bKey = ex.brandName.trim().toLowerCase();
      if (!existingByBrand.has(bKey)) {
        existingByBrand.set(bKey, ex);
      }
    }

    const matchedIds = new Set<number>();
    const toInsert: typeof validRows = [];
    const dedupedUpdates = new Map<number, (typeof validRows)[number]>();

    for (const row of validRows) {
      const match =
        existingByKey.get(makeKey(row.brandName, row.genericSalt)) ??
        existingByBrand.get(row.brandName.trim().toLowerCase());
      if (match) {
        matchedIds.add(match.id);
        dedupedUpdates.set(match.id, row);
      } else {
        toInsert.push(row);
      }
    }

    // Apply updates
    for (const [id, row] of dedupedUpdates.entries()) {
      await db
        .update(medicines)
        .set({
          brandName: row.brandName,
          genericSalt: row.genericSalt,
          manufacturer: row.manufacturer,
          category: row.category,
          dosageForm: row.dosageForm,
          packSize: row.packSize,
          batchNumber: row.batchNumber,
          expiryMonth: row.expiryMonth,
          stockQty: row.stockQty,
          stockUnit: row.stockUnit,
          stockStatus: row.stockStatus,
          ptr: row.ptr,
          ptc: row.ptc,
          mrp: row.mrp,
          scheduleType: row.scheduleType,
          isActive: true,
          lastVerifiedAt: now,
          updatedAt: now,
        })
        .where(eq(medicines.id, id));
      updatedCount += 1;
    }

    if (toInsert.length > 0) {
      await db.insert(medicines).values(toInsert);
      createdCount = toInsert.length;
    }

    if (body.zeroMissing) {
      const missingIds = existingRows
        .filter((ex) => !matchedIds.has(ex.id) && ex.stockQty > 0)
        .map((ex) => ex.id);
      if (missingIds.length > 0) {
        await db
          .update(medicines)
          .set({
            stockQty: 0,
            stockStatus: "out_of_stock",
            lastVerifiedAt: now,
            updatedAt: now,
          })
          .where(inArray(medicines.id, missingIds));
        zeroedCount = missingIds.length;
      }
    }
  }

  await db
    .update(stores)
    .set({ lastStockSyncedAt: now, updatedAt: now })
    .where(eq(stores.id, store.id));

  const actionSummary =
    mode === "replace"
      ? `Replaced entire stock register with ${createdCount} medicines via CSV/Excel upload`
      : mode === "append"
        ? `Added ${createdCount} medicines via CSV/Excel bulk upload`
        : `Synced ${validRows.length} medicines via CSV/Excel (${updatedCount} updated, ${createdCount} added${zeroedCount > 0 ? `, ${zeroedCount} marked out-of-stock` : ""})`;

  await db.insert(stockAuditLogs).values({
    storeId: store.id,
    actionType: "csv_import",
    summary: actionSummary,
    totalItems: validRows.length,
    performedBy: auth.session.email,
  });

  revalidatePortalCache();
  return NextResponse.json({
    mode,
    importedCount: validRows.length,
    updatedCount,
    createdCount,
    zeroedCount,
    skippedCount: rows.length - validRows.length,
    licenseWarnings,
  });
}
