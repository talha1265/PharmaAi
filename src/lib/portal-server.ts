import { headers } from "next/headers";
import { getPublicPortalData } from "./store-data";
import { resolveServerBaseUrl } from "./portal-url";

export async function getPortalPageContext() {
  const [data, hdrs] = await Promise.all([getPublicPortalData(), headers()]);
  const baseUrl = resolveServerBaseUrl(
    data.store?.publicBaseUrl,
    hdrs.get("x-forwarded-host") ?? hdrs.get("host"),
    hdrs.get("x-forwarded-proto")
  );
  return { data, baseUrl };
}
