import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { drugLicenses, stockAuditLogs } from "@/db/schema";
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
    .from(drugLicenses)
    .where(eq(drugLicenses.storeId, store.id))
    .orderBy(drugLicenses.id);

  return NextResponse.json({ licenses: rows });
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

  const formType = String(body.formType ?? "").trim();
  const formTitle = String(body.formTitle ?? "").trim();
  const licenseNumber = String(body.licenseNumber ?? "").trim();
  const holderName = String(body.holderName ?? "").trim();
  const issuingAuthority = String(body.issuingAuthority ?? "").trim();
  const issueDate = String(body.issueDate ?? "").trim();
  const expiryDate = String(body.expiryDate ?? "").trim();

  if (
    !formType ||
    !formTitle ||
    !licenseNumber ||
    !holderName ||
    !issuingAuthority ||
    !issueDate ||
    !expiryDate
  ) {
    return jsonError("All mandatory license fields must be provided.", 400);
  }

  const db = getDb();
  const [created] = await db
    .insert(drugLicenses)
    .values({
      storeId: store.id,
      formType,
      formTitle,
      licenseNumber,
      holderName,
      issuingAuthority,
      issueDate,
      expiryDate,
      status: String(body.status ?? "active"),
      documentUrl: String(body.documentUrl ?? "").trim(),
      notes: String(body.notes ?? "").trim(),
    })
    .returning();

  await db.insert(stockAuditLogs).values({
    storeId: store.id,
    actionType: "license_update",
    summary: `Added ${formType} license (${licenseNumber})`,
    totalItems: 1,
    performedBy: auth.session.email,
  });

  revalidatePortalCache();
  return NextResponse.json({ license: created }, { status: 201 });
}
