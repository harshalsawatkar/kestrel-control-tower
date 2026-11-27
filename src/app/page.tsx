import { getControlTowerDashboard } from "@/lib/analytics";
import { getServerAiStatus } from "@/lib/ai/model";
import { ControlTowerClient } from "@/components/ControlTowerClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialDashboard = await getControlTowerDashboard({
    period: "Q1_FY27",
    region: "ALL",
    unit: "CASE",
    includePendingReturns: false,
    includeDisputedFreight: false,
    includeOutOfStockPrices: false,
  });

  const aiStatus = getServerAiStatus();

  return <ControlTowerClient initialData={{ ...initialDashboard, aiStatus }} />;
}
