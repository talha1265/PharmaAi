import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { pharmacists, stockAuditLogs } from "@/db/schema";
import { getPrimaryStore, jsonError, requireAdminApi } from "@/lib/api-helpers";
import { revalidatePortalCache } from "@/lib/store-data";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const store = await getPrimaryStore();
  if (!store) return jsonError("Store not initialized.", 404);

  const db = getDb();
  const rows = await db
    .select()
    .from(pharmacists)
    .where(eq(pharmacists.storeId, store.id))
    .orderBy(desc(pharmacists.isPrimary), pharmacists.id);

  return NextResponse.json({ pharmacists: rows });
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

  const fullName = String(body.fullName ?? "").trim();
  const qualification = String(body.qualification ?? "").trim();
  const uppcRegNumber = String(body.uppcRegNumber ?? "").trim();
  const regValidUpto = String(body.regValidUpto ?? "").trim();

  if (!fullName || !qualification || !uppcRegNumber || !regValidUpto) {
    return jsonError("Pharmacist name, qualification, UPPC reg. no, and validity are required.", 400);
  }

  const isPrimary = Boolean(body.isPrimary);
  const db = getDb();

  if (isPrimary) {
    await db
      .update(pharmacists)
      .set({ isPrimary: false })
      .where(eq(pharmacists.storeId, store.id));
  }

  const [created] = await db
    .insert(pharmacists)
    .values({
      storeId: store.id,
      fullName,
      qualification,
      uppcRegNumber,
      regValidUpto,
      photoUrl: String(body.photoUrl ?? "").trim() || "/images/pharmacist-1.svg",
      dutyShift: String(body.dutyShift ?? "09:00 AM – 09:30 PM").trim(),
      phone: String(body.phone ?? "").trim(),
      isPrimary,
      isOnDuty: body.isOnDuty === undefined ? true : Boolean(body.isOnDuty),
    })
    .returning();

  await db.insert(stockAuditLogs).values({
    storeId: store.id,
    actionType: "pharmacist_update",
    summary: `Added registered pharmacist ${fullName} (${uppcRegNumber})`,
    totalItems: 1,
    performedBy: auth.session.email,
  });

  revalidatePortalCache();
  return NextResponse.json({ pharmacist: created }, { status: 201 });
}
