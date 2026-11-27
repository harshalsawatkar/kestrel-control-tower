import { NextResponse } from "next/server";
import { getControlTowerDashboard } from "@/lib/analytics";
import { getServerAiStatus } from "@/lib/ai/model";
import type { GlobalFilters, PeriodKey, UnitMode } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const filters: GlobalFilters = {
      period: (searchParams.get("period") as PeriodKey) || "Q1_FY27",
      region: searchParams.get("region") || "ALL",
      unit: (searchParams.get("unit") as UnitMode) || "CASE",
      includePendingReturns: searchParams.get("includePendingReturns") === "true",
      includeDisputedFreight: searchParams.get("includeDisputedFreight") === "true",
      includeOutOfStockPrices: searchParams.get("includeOutOfStockPrices") === "true",
    };

    const data = await getControlTowerDashboard(filters);
    const aiStatus = getServerAiStatus();

    return NextResponse.json({
      ...data,
      aiStatus,
    });
  } catch (err) {
    console.error("[/api/dashboard] error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load Control Tower dashboard" },
      { status: 500 }
    );
  }
}
