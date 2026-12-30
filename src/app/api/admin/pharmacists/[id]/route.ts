import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { pharmacists, stockAuditLogs } from "@/db/schema";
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
  const pharmacistId = Number(id);
  if (!Number.isInteger(pharmacistId) || pharmacistId <= 0) {
    return jsonError("Invalid pharmacist ID.", 400);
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
    .from(pharmacists)
    .where(and(eq(pharmacists.id, pharmacistId), eq(pharmacists.storeId, store.id)))
    .limit(1);

  if (!existing) return jsonError("Pharmacist not found.", 404);

  const isPrimary =
    typeof body.isPrimary === "boolean" ? body.isPrimary : existing.isPrimary;

  if (isPrimary && !existing.isPrimary) {
    await db
      .update(pharmacists)
      .set({ isPrimary: false })
      .where(eq(pharmacists.storeId, store.id));
  }

  const str = (key: string, fallback: string) =>
    typeof body[key] === "string" ? body[key].trim() : fallback;

  const [updated] = await db
    .update(pharmacists)
    .set({
      fullName: str("fullName", existing.fullName),
      qualification: str("qualification", existing.qualification),
      uppcRegNumber: str("uppcRegNumber", existing.uppcRegNumber),
      regValidUpto: str("regValidUpto", existing.regValidUpto),
      photoUrl: str("photoUrl", existing.photoUrl ?? ""),
      dutyShift: str("dutyShift", existing.dutyShift),
      phone: str("phone", existing.phone ?? ""),
      isPrimary,
      isOnDuty:
        typeof body.isOnDuty === "boolean" ? body.isOnDuty : existing.isOnDuty,
      updatedAt: new Date(),
    })
    .where(eq(pharmacists.id, existing.id))
    .returning();

  await db.insert(stockAuditLogs).values({
    storeId: store.id,
    actionType: "pharmacist_update",
    summary: `Updated pharmacist record for ${updated.fullName} (${updated.uppcRegNumber})`,
    totalItems: 1,
    performedBy: auth.session.email,
  });

  revalidatePortalCache();
  return NextResponse.json({ pharmacist: updated });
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
  const pharmacistId = Number(id);
  if (!Number.isInteger(pharmacistId) || pharmacistId <= 0) {
    return jsonError("Invalid pharmacist ID.", 400);
  }

  const db = getDb();
  const [deleted] = await db
    .delete(pharmacists)
    .where(and(eq(pharmacists.id, pharmacistId), eq(pharmacists.storeId, store.id)))
    .returning();

  if (!deleted) return jsonError("Pharmacist not found.", 404);

  await db.insert(stockAuditLogs).values({
    storeId: store.id,
    actionType: "pharmacist_update",
    summary: `Removed pharmacist ${deleted.fullName} (${deleted.uppcRegNumber})`,
    totalItems: 1,
    performedBy: auth.session.email,
  });

  revalidatePortalCache();
  return NextResponse.json({ ok: true });
}
