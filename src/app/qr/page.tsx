import { getPortalPageContext } from "@/lib/portal-server";
import { PublicQrView } from "@/components/PublicQrView";
import { SetupScreen } from "@/components/SetupScreen";

export const dynamic = "force-dynamic";

export default async function QrPage() {
  const { data, baseUrl } = await getPortalPageContext();

  if (!data.configured || data.empty || !data.store) {
    return <SetupScreen configured={data.configured} error={data.error} />;
  }

  return (
    <PublicQrView
      store={data.store}
      licenses={data.licenses}
      pharmacists={data.pharmacists}
      initialBaseUrl={baseUrl}
    />
  );
}
