import { getPublicPortalData } from "@/lib/store-data";
import { PublicStorefront } from "@/components/PublicStorefront";
import { SetupScreen } from "@/components/SetupScreen";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const data = await getPublicPortalData();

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
    />
  );
}
