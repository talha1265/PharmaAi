import { headers } from "next/headers";
import { getCachedPublicPortalData } from "./store-data";
import { normalizePortalBaseUrl, resolveServerBaseUrl } from "./portal-url";

/** Dynamic server context (for search/query pages like /stock?q=...) */
export async function getPortalPageContext() {
  const [data, hdrs] = await Promise.all([
    getCachedPublicPortalData(),
    headers(),
  ]);
  const baseUrl = resolveServerBaseUrl(
    data.store?.publicBaseUrl,
    hdrs.get("x-forwarded-host") ?? hdrs.get("host"),
    hdrs.get("x-forwarded-proto")
  );
  return { data, baseUrl };
}

/** Static/ISR-friendly context enabling full-route caching & instant <Link> prefetch */
export async function getStaticPortalContext() {
  const data = await getCachedPublicPortalData();
  const baseUrl =
    normalizePortalBaseUrl(data.store?.publicBaseUrl) ||
    normalizePortalBaseUrl(process.env.NEXT_PUBLIC_APP_URL) ||
    "";
  return { data, baseUrl };
}
