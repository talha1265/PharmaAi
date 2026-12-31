import { redirect } from "next/navigation";
import { getVerifiedAdminSession } from "@/lib/auth";
import { getPublicPortalData } from "@/lib/store-data";
import { SetupScreen } from "@/components/SetupScreen";
import { AdminDashboard, type AdminTabId } from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

const VALID_TABS = new Set<AdminTabId>([
  "overview",
  "medicines",
  "licenses",
  "pharmacists",
  "audit",
  "qr",
  "settings",
]);

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await getVerifiedAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const data = await getPublicPortalData();
  if (!data.configured || data.empty || !data.store) {
    return <SetupScreen configured={data.configured} error={data.error} />;
  }

  const sp = await searchParams;
  const requestedTab = sp.tab as AdminTabId | undefined;
  const initialTab: AdminTabId =
    requestedTab && VALID_TABS.has(requestedTab) ? requestedTab : "overview";

  return (
    <AdminDashboard
      admin={session}
      initialTab={initialTab}
      initialStore={data.store}
      initialLicenses={data.licenses}
      initialPharmacists={data.pharmacists}
      initialMedicines={data.medicines}
      initialAuditLogs={data.auditLogs}
    />
  );
}
