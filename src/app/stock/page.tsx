import { getPortalPageContext } from "@/lib/portal-server";
import { PublicStockView } from "@/components/PublicStockView";
import { SetupScreen } from "@/components/SetupScreen";

export const dynamic = "force-dynamic";

export default async function StockPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; category?: string }>;
}) {
  const [{ data, baseUrl }, params] = await Promise.all([
    getPortalPageContext(),
    searchParams,
  ]);

  if (!data.configured || data.empty || !data.store) {
    return <SetupScreen configured={data.configured} error={data.error} />;
  }

  return (
    <PublicStockView
      store={data.store}
      licenses={data.licenses}
      medicines={data.medicines}
      initialBaseUrl={baseUrl}
      initialQuery={params.q ?? ""}
      initialStatus={params.status ?? "all"}
      initialCategory={params.category ?? "all"}
    />
  );
}
