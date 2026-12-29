import { getPortalPageContext } from "@/lib/portal-server";
import { PublicStorefront } from "@/components/PublicStorefront";
import { SetupScreen } from "@/components/SetupScreen";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { data, baseUrl } = await getPortalPageContext();

  if (!data.configured || data.empty || !data.store) {
    return <SetupScreen configured={data.configured} error={data.error} />;
  }

  return (
    <PublicStorefront
      store={data.store}
      licenses={data.licenses}
      pharmacists={data.pharmacists}
      medicines={data.medicines}
      auditLogs={data.auditLogs}
      initialBaseUrl={baseUrl}
    />
  );
}
