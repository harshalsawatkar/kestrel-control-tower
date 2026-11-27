import { NextResponse } from "next/server";
import { generateText } from "ai";
import { getControlTowerDashboard } from "@/lib/analytics";
import { resolveLanguageModel, type RuntimeAiConfig } from "@/lib/ai/model";
import type { GlobalFilters } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 45;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      filters: GlobalFilters;
      aiConfig?: RuntimeAiConfig;
    };

    const { model, provider, modelId } = resolveLanguageModel(body.aiConfig);
    const dash = await getControlTowerDashboard(body.filters);

    const snapshot = {
      period: dash.meta.periodRange.label,
      region: dash.meta.filters.region,
      unit: dash.meta.filters.unit,
      kpis: dash.kpis,
      worstOutlets: dash.worstPerformers.outlets.slice(0, 3),
      worstRoutes: dash.worstPerformers.routes.slice(0, 3),
      routesBreachSummary: dash.worstPerformers.routesBreachSummary,
      worstWarehouses: dash.worstPerformers.warehouses.slice(0, 3),
      topBleedingCategories: dash.worstPerformers.categories.slice(0, 3),
    };

    const { text } = await generateText({
      model,
      temperature: 0.15,
      system:
        "You are writing Divya Raghavan's 60-second Morning Supply Chain Executive Brief for Kestrel Provisions. Output 4 ultra-crisp Markdown bullets (Service & OTIF, Cold Chain, Financial Leakage, Shelf Price Gap) citing exact numbers, specific warehouse/route/outlet codes, and one concrete action per bullet. No greeting, no filler.",
      prompt: `Generate the executive risk brief for this live Control Tower snapshot:\n${JSON.stringify(snapshot)}`,
    });

    return NextResponse.json({
      brief: text,
      provider,
      modelId,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate AI brief" },
      { status: 400 }
    );
  }
}
