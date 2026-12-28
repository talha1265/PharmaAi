import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { getPublicPortalData } from "@/lib/store-data";
import { SetupScreen } from "@/components/SetupScreen";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const data = await getPublicPortalData();
  if (!data.configured || data.empty || !data.store) {
    return <SetupScreen configured={data.configured} error={data.error} />;
  }

  return (
    <AdminDashboard
      admin={session}
      initialStore={data.store}
      initialLicenses={data.licenses}
      initialPharmacists={data.pharmacists}
      initialMedicines={data.medicines}
      initialAuditLogs={data.auditLogs}
    />
  );
}
