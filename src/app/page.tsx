import { getStaticPortalContext } from "@/lib/portal-server";
import { PublicStorefront } from "@/components/PublicStorefront";
import { SetupScreen } from "@/components/SetupScreen";

export const revalidate = 60;

export default async function HomePage() {
  const { data, baseUrl } = await getStaticPortalContext();

  if (!data.configured || data.empty || !data.store) {
    return <SetupScreen configured={data.configured} error={data.error} />;
  }

  return (
    <PublicStorefront
      store={data.store}
      licenses={data.licenses}
      pharmacists={data.pharmacists}
      medicines={data.medicines}
      initialBaseUrl={baseUrl}
    />
  );
}
