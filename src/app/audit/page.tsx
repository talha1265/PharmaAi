import { getPortalPageContext } from "@/lib/portal-server";
import { PublicAuditView } from "@/components/PublicAuditView";
import { SetupScreen } from "@/components/SetupScreen";

export const dynamic = "force-dynamic";

export default async function AuditPage() {
  const { data, baseUrl } = await getPortalPageContext();

  if (!data.configured || data.empty || !data.store) {
    return <SetupScreen configured={data.configured} error={data.error} />;
  }

  return (
    <PublicAuditView
      store={data.store}
      licenses={data.licenses}
      pharmacists={data.pharmacists}
      medicineCount={data.medicines.length}
      auditLogs={data.auditLogs}
      initialBaseUrl={baseUrl}
    />
  );
}
