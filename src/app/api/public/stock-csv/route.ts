import { NextResponse } from "next/server";
import { getPublicPortalData } from "@/lib/store-data";

export const dynamic = "force-dynamic";

function csvEscape(val: string | number | null | undefined): string {
  const str = String(val ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET() {
  const data = await getPublicPortalData();
  if (!data.store) {
    return NextResponse.json({ error: "Store not initialized." }, { status: 404 });
  }

  const headers = [
    "Brand Name",
    "Generic Salt",
    "Manufacturer",
    "Category",
    "Dosage Form",
    "Pack Size",
    "Batch Number",
    "Expiry Month",
    "Stock Qty",
    "Stock Unit",
    "Availability Status",
    "Schedule",
    "PTR (INR)",
    "PTC (INR)",
    "MRP (INR)",
    "Last Verified At",
  ];

  const rows = data.medicines.map((m) =>
    [
      m.brandName,
      m.genericSalt,
      m.manufacturer,
      m.category,
      m.dosageForm,
      m.packSize,
      m.batchNumber,
      m.expiryMonth,
      m.stockQty,
      m.stockUnit,
      m.stockStatus,
      m.scheduleType,
      m.ptr,
      m.ptc,
      m.mrp,
      new Date(m.lastVerifiedAt).toISOString(),
    ]
      .map(csvEscape)
      .join(",")
  );

  const csvContent = [headers.join(","), ...rows].join("\n");
  const filename = `${data.store.slug}-fsda-weekly-stock.csv`;

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
