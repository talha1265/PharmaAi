import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { stockAuditLogs, stores } from "@/db/schema";
import { getPrimaryStore, jsonError, requireAdminApi } from "@/lib/api-helpers";
import { normalizePortalBaseUrl } from "@/lib/portal-url";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const store = await getPrimaryStore();
  if (!store) return jsonError("Store not initialized.", 404);
  return NextResponse.json({ store });
}

export async function PATCH(req: NextRequest) {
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

  const str = (key: string, fallback: string) =>
    typeof body[key] === "string" ? body[key].trim() : fallback;

  const storeName = str("storeName", store.storeName);
  const proprietorName = str("proprietorName", store.proprietorName);
  const addressLine1 = str("addressLine1", store.addressLine1);
  const city = str("city", store.city);
  const district = str("district", store.district);
  const pincode = str("pincode", store.pincode);
  const phone = str("phone", store.phone);

  if (!storeName || !proprietorName || !addressLine1 || !district || !pincode || !phone) {
    return jsonError("Required store fields cannot be empty.", 400);
  }

  const storeType =
    body.storeType === "hospital" || body.storeType === "retail"
      ? body.storeType
      : store.storeType;

  const rawHeroImageUrl =
    typeof body.heroImageUrl === "string"
      ? body.heroImageUrl.trim()
      : (store.heroImageUrl ?? "");

  if (
    rawHeroImageUrl &&
    !/^(https?:\/\/|\/)/.test(rawHeroImageUrl)
  ) {
    return jsonError(
      "Hero image URL must start with /, http://, or https://.",
      400
    );
  }
  if (
    rawHeroImageUrl &&
    (/\?type=pdf$/i.test(rawHeroImageUrl) || /\.pdf($|\?)/i.test(rawHeroImageUrl))
  ) {
    return jsonError("Hero banner must be an image (JPEG, PNG, WebP, or SVG).", 400);
  }

  const rawMapDirectionsUrl = str("mapDirectionsUrl", store.mapDirectionsUrl ?? "");
  if (rawMapDirectionsUrl && !/^https?:\/\//i.test(rawMapDirectionsUrl)) {
    return jsonError(
      "Google Maps Directions URL must start with http:// or https://.",
      400
    );
  }

  const db = getDb();
  const [updated] = await db
    .update(stores)
    .set({
      storeName,
      storeNameHi: str("storeNameHi", store.storeNameHi ?? ""),
      proprietorName,
      constitution: str("constitution", store.constitution),
      storeType,
      showWholesalePricing:
        typeof body.showWholesalePricing === "boolean"
          ? body.showWholesalePricing
          : store.showWholesalePricing,
      addressLine1,
      addressLine2: str("addressLine2", store.addressLine2 ?? ""),
      city,
      district,
      state: str("state", store.state),
      pincode,
      phone,
      whatsappNumber: str("whatsappNumber", store.whatsappNumber ?? ""),
      email: str("email", store.email ?? ""),
      openingHours: str("openingHours", store.openingHours),
      fsdaCircularRef: str("fsdaCircularRef", store.fsdaCircularRef),
      fsdaDivision: str("fsdaDivision", store.fsdaDivision),
      gstin: str("gstin", store.gstin ?? ""),
      publicBaseUrl: normalizePortalBaseUrl(
        str("publicBaseUrl", store.publicBaseUrl ?? "")
      ),
      heroImageUrl: rawHeroImageUrl,
      heroTitle: str("heroTitle", store.heroTitle ?? ""),
      heroHighlight: str("heroHighlight", store.heroHighlight ?? ""),
      aboutText: str("aboutText", store.aboutText ?? ""),
      mapDirectionsUrl: rawMapDirectionsUrl,
      emergencyNotice: str("emergencyNotice", store.emergencyNotice ?? ""),
      updatedAt: new Date(),
    })
    .where(eq(stores.id, store.id))
    .returning();

  await db.insert(stockAuditLogs).values({
    storeId: store.id,
    actionType: "store_update",
    summary: `Updated store profile & compliance settings (${updated.storeName})`,
    totalItems: 0,
    performedBy: auth.session.email,
  });

  revalidatePath("/");
  revalidatePath("/stock");
  revalidatePath("/qr");

  return NextResponse.json({ store: updated });
}
