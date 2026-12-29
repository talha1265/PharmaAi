import { getPortalPageContext } from "@/lib/portal-server";
import { PublicLicensesView } from "@/components/PublicLicensesView";
import { SetupScreen } from "@/components/SetupScreen";

export const dynamic = "force-dynamic";

export default async function LicensesPage() {
  const { data, baseUrl } = await getPortalPageContext();

  if (!data.configured || data.empty || !data.store) {
    return <SetupScreen configured={data.configured} error={data.error} />;
  }

  return (
    <PublicLicensesView
      store={data.store}
      licenses={data.licenses}
      initialBaseUrl={baseUrl}
    />
  );
}
