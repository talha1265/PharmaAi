import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { drugLicenses, stockAuditLogs } from "@/db/schema";
import { getPrimaryStore, jsonError, requireAdminApi } from "@/lib/api-helpers";
import { revalidatePortalCache } from "@/lib/store-data";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const store = await getPrimaryStore();
  if (!store) return jsonError("Store not initialized.", 404);

  const { id } = await context.params;
  const licenseId = Number(id);
  if (!Number.isInteger(licenseId) || licenseId <= 0) {
    return jsonError("Invalid license ID.", 400);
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
    .from(drugLicenses)
    .where(and(eq(drugLicenses.id, licenseId), eq(drugLicenses.storeId, store.id)))
    .limit(1);

  if (!existing) return jsonError("License not found.", 404);

  const str = (key: string, fallback: string) =>
    typeof body[key] === "string" ? body[key].trim() : fallback;

  const [updated] = await db
    .update(drugLicenses)
    .set({
      formType: str("formType", existing.formType),
      formTitle: str("formTitle", existing.formTitle),
      licenseNumber: str("licenseNumber", existing.licenseNumber),
      holderName: str("holderName", existing.holderName),
      issuingAuthority: str("issuingAuthority", existing.issuingAuthority),
      issueDate: str("issueDate", existing.issueDate),
      expiryDate: str("expiryDate", existing.expiryDate),
      status: str("status", existing.status),
      documentUrl: str("documentUrl", existing.documentUrl ?? ""),
      notes: str("notes", existing.notes ?? ""),
      updatedAt: new Date(),
    })
    .where(eq(drugLicenses.id, existing.id))
    .returning();

  await db.insert(stockAuditLogs).values({
    storeId: store.id,
    actionType: "license_update",
    summary: `Updated ${updated.formType} license (${updated.licenseNumber})`,
    totalItems: 1,
    performedBy: auth.session.email,
  });

  revalidatePortalCache();
  return NextResponse.json({ license: updated });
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
  const licenseId = Number(id);
  if (!Number.isInteger(licenseId) || licenseId <= 0) {
    return jsonError("Invalid license ID.", 400);
  }

  const db = getDb();
  const [deleted] = await db
    .delete(drugLicenses)
    .where(and(eq(drugLicenses.id, licenseId), eq(drugLicenses.storeId, store.id)))
    .returning();

  if (!deleted) return jsonError("License not found.", 404);

  await db.insert(stockAuditLogs).values({
    storeId: store.id,
    actionType: "license_update",
    summary: `Removed ${deleted.formType} license (${deleted.licenseNumber})`,
    totalItems: 1,
    performedBy: auth.session.email,
  });

  revalidatePortalCache();
  return NextResponse.json({ ok: true });
}
