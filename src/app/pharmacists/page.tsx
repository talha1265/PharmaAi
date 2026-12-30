import { getStaticPortalContext } from "@/lib/portal-server";
import { PublicPharmacistsView } from "@/components/PublicPharmacistsView";
import { SetupScreen } from "@/components/SetupScreen";

export const revalidate = 60;

export default async function PharmacistsPage() {
  const { data, baseUrl } = await getStaticPortalContext();

  if (!data.configured || data.empty || !data.store) {
    return <SetupScreen configured={data.configured} error={data.error} />;
  }

  return (
    <PublicPharmacistsView
      store={data.store}
      pharmacists={data.pharmacists}
      initialBaseUrl={baseUrl}
    />
  );
}
