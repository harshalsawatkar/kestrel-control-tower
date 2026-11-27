"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  Sparkles,
  AlertTriangle,
  ShieldAlert,
  ThermometerSnowflake,
  Truck,
  IndianRupee,
  Tag,
  KeyRound,
  FileText,
  Loader2,
  ArrowUpRight,
  ArrowDownRight,
  Layers,
  CheckCircle2,
} from "lucide-react";
import { PERIOD_RANGES, type GlobalFilters, type PeriodKey, type UnitMode } from "@/lib/types";
import { AiSettingsModal, loadStoredAiConfig } from "./AiSettingsModal";
import { DqAuditDrawer, type DqAuditRow } from "./DqAuditDrawer";
import { AskAnythingDrawer } from "./AskAnythingDrawer";
import { MarkdownLite } from "./MarkdownLite";
import type { ProviderStatus, RuntimeAiConfig } from "@/lib/ai/model";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DashboardPayload = Record<string, any> & { aiStatus?: ProviderStatus };

function formatInrCompact(val: number | null | undefined): string {
  const n = Number(val || 0);
  const abs = Math.abs(n);
  if (abs >= 1_00_00_000) return `₹${(n / 1_00_00_000).toFixed(2)} Cr`;
  if (abs >= 1_00_000) return `₹${(n / 1_00_000).toFixed(2)} L`;
  if (abs >= 1_000) return `₹${(n / 1_000).toFixed(1)}K`;
  return `₹${n.toFixed(0)}`;
}

function DeltaPill({
  delta,
  suffix = "pts",
  invertGood = false,
}: {
  delta: number;
  suffix?: string;
  invertGood?: boolean;
}) {
  const isPos = delta > 0;
  const isZero = Math.abs(delta) < 0.01;
  if (isZero) {
    return <span className="text-[11px] font-mono text-slate-400">0.00 {suffix}</span>;
  }
  const good = invertGood ? !isPos : isPos;
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[11px] font-medium ${
        good ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"
      }`}
    >
      {isPos ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {isPos ? "+" : ""}
      {delta.toFixed(2)} {suffix}
    </span>
  );
}

type ActiveTab = "OVERVIEW" | "SERVICE" | "COLD_CHAIN" | "MONEY" | "PRICE";

export function ControlTowerClient({ initialData }: { initialData: DashboardPayload }) {
  const [data, setData] = useState<DashboardPayload>(initialData);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("OVERVIEW");

  const [filters, setFilters] = useState<GlobalFilters>({
    period: "Q1_FY27",
    region: "ALL",
    unit: "CASE",
    includePendingReturns: false,
    includeDisputedFreight: false,
    includeOutOfStockPrices: false,
  });

  const [aiConfig, setAiConfig] = useState<RuntimeAiConfig | undefined>(undefined);
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [dqOpen, setDqOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [queuedQuestion, setQueuedQuestion] = useState<string | null>(null);

  const [briefText, setBriefText] = useState<string | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);

  useEffect(() => {
    setAiConfig(loadStoredAiConfig());
  }, []);

  const fetchDashboard = useCallback(async (nextFilters: GlobalFilters) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        period: nextFilters.period,
        region: nextFilters.region,
        unit: nextFilters.unit,
        includePendingReturns: String(Boolean(nextFilters.includePendingReturns)),
        includeDisputedFreight: String(Boolean(nextFilters.includeDisputedFreight)),
        includeOutOfStockPrices: String(Boolean(nextFilters.includeOutOfStockPrices)),
      });
      const res = await fetch(`/api/dashboard?${qs.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const updateFilter = <K extends keyof GlobalFilters>(key: K, val: GlobalFilters[K]) => {
    const next = { ...filters, [key]: val };
    setFilters(next);
    setBriefText(null);
    fetchDashboard(next);
  };

  const askCopilot = (question?: string) => {
    if (question) setQueuedQuestion(question);
    setCopilotOpen(true);
  };

  const generateExecutiveBrief = async () => {
    setBriefLoading(true);
    setBriefError(null);
    try {
      const res = await fetch("/api/brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filters, aiConfig }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBriefError(json.error || "Failed to generate brief");
      } else {
        setBriefText(json.brief);
      }
    } catch (err) {
      setBriefError(err instanceof Error ? err.message : "Network error");
    } finally {
      setBriefLoading(false);
    }
  };

  const kpis = data.kpis;
  const wp = data.worstPerformers;
  const regions = (data.meta?.regions || []) as Array<{
    region_name: string;
    regional_manager: string;
    hq_city: string;
  }>;
  const activeRegionObj = regions.find((r) => r.region_name === filters.region);
  const hasAnyAiKey = Boolean(data.aiStatus?.configured || aiConfig?.apiKey);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Persistent Top Control Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0b101b]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 lg:px-6">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 font-black text-slate-950 shadow-lg shadow-sky-500/20">
              KP
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-white sm:text-base">
                  Kestrel Provisions · Supply Chain Control Tower
                </h1>
                {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <span>Snapshot: 30 Jun 2026 (FY27 Q1)</span>
                {activeRegionObj && (
                  <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-sky-300">
                    RM: {activeRegionObj.regional_manager} ({activeRegionObj.hq_city})
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Global Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Period Selector (Defaults to Q1 FY27 for Board) */}
            <select
              aria-label="Select Period"
              value={filters.period}
              onChange={(e) => updateFilter("period", e.target.value as PeriodKey)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white focus:border-sky-500 focus:outline-none"
            >
              {Object.values(PERIOD_RANGES).map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>

            {/* Region Selector (Regional Manager views) */}
            <select
              aria-label="Select Region"
              value={filters.region}
              onChange={(e) => updateFilter("region", e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white focus:border-sky-500 focus:outline-none"
            >
              <option value="ALL">All India (5 Regions)</option>
              {regions.map((r) => (
                <option key={r.region_name} value={r.region_name}>
                  {r.region_name} — {r.regional_manager}
                </option>
              ))}
            </select>

            {/* Cases <-> Eaches Toggle (Divya vs Rakesh reconciliation) */}
            <div className="flex items-center rounded-lg border border-slate-700 bg-slate-900 p-0.5 text-xs">
              {(["CASE", "EACH"] as UnitMode[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => updateFilter("unit", u)}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${
                    filters.unit === u
                      ? "bg-sky-500 text-slate-950"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {u === "CASE" ? "Cases (Ops)" : "Eaches (Sales)"}
                </button>
              ))}
            </div>

            {/* Data Quality Ledger Badge */}
            <button
              type="button"
              onClick={() => setDqOpen(true)}
              className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
            >
              <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
              <span>{(data.dqAudit || []).length} DQ Caveats</span>
            </button>

            {/* AI Key Status */}
            <button
              type="button"
              onClick={() => setAiSettingsOpen(true)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
              title="Configure LLM API Key"
            >
              {hasAnyAiKey ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <KeyRound className="h-3.5 w-3.5 text-amber-400" />
              )}
              <span className="hidden sm:inline">{hasAnyAiKey ? "AI Ready" : "AI Key"}</span>
            </button>

            {/* Slide-Over Ask-Anything Copilot Trigger */}
            <button
              type="button"
              onClick={() => askCopilot()}
              className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-md shadow-sky-500/20 transition hover:bg-sky-400"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Ask Anything
            </button>
          </div>
        </div>

        {/* Navigation Sub-Bar */}
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 overflow-x-auto border-t border-slate-800/60 px-4 lg:px-6">
          <nav className="flex items-center gap-1 py-1.5 text-xs">
            {(
              [
                { id: "OVERVIEW", label: "Command Center (All 4 Quadrants)", icon: Layers },
                { id: "SERVICE", label: "1. Service & Catalog", icon: Truck },
                { id: "COLD_CHAIN", label: "2. Cold Chain & Expiry", icon: ThermometerSnowflake },
                { id: "MONEY", label: "3. Money & Carriers", icon: IndianRupee },
                { id: "PRICE", label: "4. Shelf Price (BazaarPulse)", icon: Tag },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium whitespace-nowrap transition ${
                    active
                      ? "bg-slate-800 text-sky-300 border border-slate-700"
                      : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={generateExecutiveBrief}
            disabled={briefLoading}
            className="my-1 flex shrink-0 items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300 hover:bg-sky-500/20 disabled:opacity-50"
          >
            {briefLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileText className="h-3.5 w-3.5" />
            )}
            60s AI Morning Brief
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 space-y-5 px-4 py-5 lg:px-6">
        {/* Optional External Bundle Missing Banner */}
        {!data.meta?.externalLoaded && (
          <div className="flex items-center justify-between rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            <span>
              External Partner API & BazaarPulse cache not loaded yet. Run{" "}
              <code className="rounded bg-slate-900 px-1.5 py-0.5">npm run ingest</code> to populate
              carrier freight invoices and shelf prices.
            </span>
          </div>
        )}

        {/* On-Demand AI Executive Brief Panel */}
        {(briefText || briefError) && (
          <div className="rounded-xl border border-sky-500/30 bg-slate-900/80 p-4">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-300">
                <Sparkles className="h-4 w-4" /> Executive Risk Brief ·{" "}
                {data.meta?.periodRange?.label} · {filters.region}
              </div>
              <button
                type="button"
                onClick={() => {
                  setBriefText(null);
                  setBriefError(null);
                }}
                className="text-xs text-slate-400 hover:text-white"
              >
                Dismiss
              </button>
            </div>
            {briefError ? (
              <div className="flex items-center justify-between text-xs text-amber-300">
                <span>{briefError}</span>
                <button
                  type="button"
                  onClick={() => setAiSettingsOpen(true)}
                  className="rounded bg-amber-400 px-2.5 py-1 font-semibold text-slate-950"
                >
                  Configure Key
                </button>
              </div>
            ) : (
              briefText && <MarkdownLite content={briefText} />
            )}
          </div>
        )}

        {/* 6-Card Executive KPI Strip (Always visible) */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {/* 1. Fill Rate */}
          <div className="rounded-xl border border-slate-800 bg-[#111827] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>FILL RATE ({filters.unit}S)</span>
              <DeltaPill delta={kpis.fillRateDeltaPts} />
            </div>
            <div className="mt-1.5 text-2xl font-bold tracking-tight text-white">
              {kpis.fillRatePct.toFixed(2)}%
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80 pt-1.5">
              <span>Cases: {kpis.caseFillRatePct}%</span>
              <span>Eaches: {kpis.eachFillRatePct}%</span>
            </div>
          </div>

          {/* 2. Operational OTIF */}
          <div className="rounded-xl border border-slate-800 bg-[#111827] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>OPERATIONAL OTIF</span>
              <DeltaPill delta={kpis.otifDeltaPts} />
            </div>
            <div className="mt-1.5 text-2xl font-bold tracking-tight text-white">
              {kpis.otifPct.toFixed(2)}%
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80 pt-1.5">
              <span>On-Time ≤30m: {kpis.onTimePct}%</span>
              <span>Full: {kpis.inFullPct}%</span>
            </div>
          </div>

          {/* 3. Cold Chain Excursions */}
          <div className="rounded-xl border border-slate-800 bg-[#111827] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>CHILLED EXCURSIONS</span>
              <DeltaPill delta={kpis.chilledExcursionsDelta} suffix="/100" invertGood />
            </div>
            <div className="mt-1.5 text-2xl font-bold tracking-tight text-amber-300">
              {kpis.chilledExcursionsPer100.toFixed(2)}
              <span className="ml-1 text-xs font-normal text-slate-400">/ 100</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80 pt-1.5">
              <span>Non-reefer: {kpis.reeferMismatchCount.toLocaleString()}</span>
              <span>90+ Stock: {formatInrCompact(kpis.nearExpiryValueInr)}</span>
            </div>
          </div>

          {/* 4. Freight / Delivered Case */}
          <div className="rounded-xl border border-slate-800 bg-[#111827] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>FREIGHT / DELIV. CASE</span>
              <DeltaPill delta={kpis.freightPerCaseDeltaInr} suffix="₹" invertGood />
            </div>
            <div className="mt-1.5 text-2xl font-bold tracking-tight text-white">
              ₹{kpis.freightPerCaseInr.toFixed(2)}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80 pt-1.5">
              <span>Total: {formatInrCompact(kpis.totalFreightInr)}</span>
              <span>Detention: {formatInrCompact(kpis.totalDetentionInr)}</span>
            </div>
          </div>

          {/* 5. Returns & Credit Notes Leakage */}
          <div className="rounded-xl border border-slate-800 bg-[#111827] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>RETURNS % DISPATCH</span>
              <DeltaPill delta={kpis.returnsPctDeltaPts} invertGood />
            </div>
            <div className="mt-1.5 text-2xl font-bold tracking-tight text-rose-300">
              {kpis.returnsPctOfDispatch.toFixed(2)}%
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80 pt-1.5">
              <span>Credits: {formatInrCompact(kpis.totalReturnsInr)}</span>
              <span>Cold-Chain: {formatInrCompact(kpis.coldChainReturnsInr)}</span>
            </div>
          </div>

          {/* 6. Shelf Price Gap vs MRP */}
          <div className="rounded-xl border border-slate-800 bg-[#111827] p-3.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>SHELF PRICE VS MRP</span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                {kpis.monitoredSkusCount} SKUs
              </span>
            </div>
            <div className="mt-1.5 text-2xl font-bold tracking-tight text-sky-300">
              {kpis.avgPriceGapVsMrpPct !== null ? `${kpis.avgPriceGapVsMrpPct}%` : "N/A"}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800/80 pt-1.5">
              <span>
                {kpis.avgPriceGapVsMrpPct !== null
                  ? `Below MRP (${kpis.undercutListingsCount}/${kpis.totalPriceListings})`
                  : "No BazaarPulse city in region"}
              </span>
            </div>
          </div>
        </section>

        {/* ===================== TAB: COMMAND CENTER (ALL 4 QUADRANTS) ===================== */}
        {activeTab === "OVERVIEW" && (
          <div className="space-y-5">
            {/* 2x2 Immediate Worst Performers Grid */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {/* Panel 1: Worst Active Outlets by Fill Rate */}
              <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-rose-300">
                      Worst Performing Outlets · {filters.unit} Fill Rate
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Clean active outlets only (excludes test TST*, closed & soft-deleted)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      askCopilot(
                        "Which five outlets had the lowest case fill rate last month, excluding closed and test outlets?"
                      )
                    }
                    className="text-[11px] font-medium text-sky-400 hover:underline"
                  >
                    Investigate in Copilot →
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                        <th className="pb-2 font-medium">Outlet</th>
                        <th className="pb-2 font-medium">City · Ch</th>
                        <th className="pb-2 text-right font-medium">Orders</th>
                        <th className="pb-2 text-right font-medium">Fill %</th>
                        <th className="pb-2 text-right font-medium">Short Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {(wp.outlets || []).map((o: Record<string, unknown>) => (
                        <tr key={String(o.outlet_code)} className="hover:bg-slate-800/40">
                          <td className="py-2 pr-2">
                            <span className="font-mono text-[11px] text-sky-300">
                              {String(o.outlet_code)}
                            </span>{" "}
                            <span className="font-medium text-slate-200">
                              {String(o.outlet_name)}
                            </span>
                          </td>
                          <td className="py-2 pr-2 text-slate-400">
                            {String(o.city)} · {String(o.channel)}
                          </td>
                          <td className="py-2 text-right font-mono text-slate-300">
                            {String(o.orders_count)}
                          </td>
                          <td className="py-2 text-right font-mono font-bold text-rose-400">
                            {Number(o.fill_rate_pct).toFixed(2)}%
                          </td>
                          <td className="py-2 text-right font-mono text-slate-300">
                            {formatInrCompact(Number(o.short_value_inr))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Panel 2: Worst Routes (>2h Late) + Systemic Breach Banner */}
              <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                      Worst Delivery Routes · Severe Delays (&gt;2h Late)
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Ranked by share of dispatches exceeding 120 minutes delay
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      askCopilot(
                        "Which routes are more than two hours late on more than one delivery in ten?"
                      )
                    }
                    className="text-[11px] font-medium text-sky-400 hover:underline"
                  >
                    Diagnose Routes →
                  </button>
                </div>

                {wp.routesBreachSummary && (
                  <div className="mb-2.5 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    <span>
                      <strong>Systemic SLA Breach:</strong>{" "}
                      {wp.routesBreachSummary.breaching_routes} of{" "}
                      {wp.routesBreachSummary.total_routes} active routes breach the &gt;10%
                      two-hour-late threshold (range {wp.routesBreachSummary.min_late_pct}%–
                      {wp.routesBreachSummary.max_late_pct}%).
                    </span>
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                        <th className="pb-2 font-medium">Route</th>
                        <th className="pb-2 font-medium">DC · Region</th>
                        <th className="pb-2 text-right font-medium">Dispatches</th>
                        <th className="pb-2 text-right font-medium">&gt;2h Late %</th>
                        <th className="pb-2 text-right font-medium">OTIF %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {(wp.routes || []).map((rt: Record<string, unknown>) => (
                        <tr key={String(rt.route_code)} className="hover:bg-slate-800/40">
                          <td className="py-2 pr-2">
                            <span className="font-mono text-[11px] text-amber-300">
                              {String(rt.route_code)}
                            </span>{" "}
                            <span className="text-slate-200">{String(rt.route_name)}</span>
                          </td>
                          <td className="py-2 pr-2 text-slate-400">
                            {String(rt.warehouse_code)} · {String(rt.region_name)}
                          </td>
                          <td className="py-2 text-right font-mono text-slate-300">
                            {String(rt.deliveries_count)}
                          </td>
                          <td className="py-2 text-right font-mono font-bold text-amber-400">
                            {Number(rt.late_gt_2h_pct).toFixed(1)}%
                          </td>
                          <td className="py-2 text-right font-mono text-slate-300">
                            {Number(rt.otif_pct).toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Panel 3: All 8 Distribution Centres Scorecard */}
              <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-sky-300">
                      Distribution Centre Scorecard (Service · Cold Chain · Freight ₹/Case)
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Reconciles Case Fill, Each Fill, Operational OTIF, Excursions & Partner API
                      Freight
                    </p>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                        <th className="pb-2 font-medium">Warehouse</th>
                        <th className="pb-2 text-right font-medium">Case Fill</th>
                        <th className="pb-2 text-right font-medium">Each Fill</th>
                        <th className="pb-2 text-right font-medium">OTIF %</th>
                        <th className="pb-2 text-right font-medium">Exc/100</th>
                        <th className="pb-2 text-right font-medium">Freight/Case</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {(wp.warehouses || []).map((w: Record<string, unknown>) => (
                        <tr key={String(w.warehouse_code)} className="hover:bg-slate-800/40">
                          <td className="py-2 pr-2">
                            <span className="font-mono text-[11px] text-sky-300">
                              {String(w.warehouse_code)}
                            </span>{" "}
                            <span className="font-medium text-slate-200">
                              {String(w.warehouse_name)}
                            </span>
                          </td>
                          <td className="py-2 text-right font-mono text-slate-200">
                            {Number(w.case_fill_rate_pct).toFixed(2)}%
                          </td>
                          <td className="py-2 text-right font-mono text-slate-400">
                            {Number(w.each_fill_rate_pct).toFixed(2)}%
                          </td>
                          <td className="py-2 text-right font-mono font-semibold text-white">
                            {Number(w.otif_pct).toFixed(2)}%
                          </td>
                          <td className="py-2 text-right font-mono text-amber-300">
                            {Number(w.excursions_per_100_chilled || 0).toFixed(2)}
                          </td>
                          <td className="py-2 text-right font-mono font-semibold text-emerald-300">
                            ₹{Number(w.freight_per_case_inr || 0).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Panel 4: Category Financial Leakage & Leading Return Reason */}
              <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                      Category Margin Leakage · Credit Notes vs Dispatch Value
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Approved credit notes as % of clean line-level dispatch value
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      askCopilot(
                        "Which categories drive the largest value of returns, and what is the leading reason code?"
                      )
                    }
                    className="text-[11px] font-medium text-sky-400 hover:underline"
                  >
                    Drill into Returns →
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                        <th className="pb-2 font-medium">Category</th>
                        <th className="pb-2 text-right font-medium">Dispatch Value</th>
                        <th className="pb-2 text-right font-medium">Returns Value</th>
                        <th className="pb-2 text-right font-medium">Leakage %</th>
                        <th className="pb-2 font-medium pl-3">Top Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {(wp.categories || []).map((c: Record<string, unknown>) => (
                        <tr key={String(c.category)} className="hover:bg-slate-800/40">
                          <td className="py-2 font-medium text-slate-200">{String(c.category)}</td>
                          <td className="py-2 text-right font-mono text-slate-300">
                            {formatInrCompact(Number(c.dispatch_value_inr))}
                          </td>
                          <td className="py-2 text-right font-mono font-semibold text-rose-300">
                            {formatInrCompact(Number(c.returns_value_inr))}
                          </td>
                          <td className="py-2 text-right font-mono text-rose-400">
                            {Number(c.returns_pct_of_dispatch).toFixed(2)}%
                          </td>
                          <td className="py-2 pl-3 text-slate-300">{String(c.leading_reason)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Regional Manager Comparison + 18m Trend */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              <div className="xl:col-span-5 rounded-xl border border-slate-800 bg-[#111827] p-4">
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-200">
                  Regional Performance Matrix ({data.meta?.periodRange?.label})
                </h3>
                <p className="mb-3 text-[11px] text-slate-400">
                  Click any region to filter the entire Control Tower for that Regional Manager
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                        <th className="pb-2">Region · RM</th>
                        <th className="pb-2 text-right">Case Fill</th>
                        <th className="pb-2 text-right">Each Fill</th>
                        <th className="pb-2 text-right">OTIF %</th>
                        <th className="pb-2 text-right">&gt;2h Late</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {(data.service?.byRegion || []).map((rg: Record<string, unknown>) => {
                        const selected = filters.region === rg.region_name;
                        return (
                          <tr
                            key={String(rg.region_name)}
                            onClick={() =>
                              updateFilter(
                                "region",
                                selected ? "ALL" : String(rg.region_name)
                              )
                            }
                            className={`cursor-pointer transition ${
                              selected ? "bg-sky-500/15" : "hover:bg-slate-800/50"
                            }`}
                          >
                            <td className="py-2.5">
                              <div className="font-semibold text-white">
                                {String(rg.region_name)}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {String(rg.regional_manager)}
                              </div>
                            </td>
                            <td className="py-2.5 text-right font-mono text-slate-200">
                              {Number(rg.case_fill_rate_pct).toFixed(2)}%
                            </td>
                            <td className="py-2.5 text-right font-mono text-slate-400">
                              {Number(rg.each_fill_rate_pct).toFixed(2)}%
                            </td>
                            <td className="py-2.5 text-right font-mono font-bold text-sky-300">
                              {Number(rg.otif_pct).toFixed(2)}%
                            </td>
                            <td className="py-2.5 text-right font-mono text-amber-300">
                              {Number(rg.late_gt_2h_pct).toFixed(1)}%
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="xl:col-span-7 rounded-xl border border-slate-800 bg-[#111827] p-4">
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-200">
                  18-Month Service Trajectory (Case Fill % · Each Fill % · Operational OTIF %)
                </h3>
                <p className="mb-3 text-[11px] text-slate-400">
                  Jan 2025 – Jun 2026 ({filters.region === "ALL" ? "All India" : filters.region})
                </p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.service?.monthlyTrend || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} domain={[40, 100]} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderColor: "#334155",
                          fontSize: 12,
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line
                        type="monotone"
                        dataKey="case_fill_rate_pct"
                        name="Case Fill %"
                        stroke="#38bdf8"
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="each_fill_rate_pct"
                        name="Each Fill %"
                        stroke="#a78bfa"
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="otif_pct"
                        name="Operational OTIF %"
                        stroke="#34d399"
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================== TAB 1: SERVICE & CATALOG ===================== */}
        {activeTab === "SERVICE" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {/* Short Reasons */}
              <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-200">
                  Short-Delivery Root Causes ({filters.unit}S Lost)
                </h3>
                <p className="mb-3 text-[11px] text-slate-400">
                  Value & volume unfulfilled by short_reason_code in {data.meta?.periodRange?.label}
                </p>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.service?.shortReasons || []} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis type="number" stroke="#94a3b8" fontSize={11} />
                      <YAxis
                        type="category"
                        dataKey="short_reason_code"
                        stroke="#94a3b8"
                        fontSize={10}
                        width={145}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderColor: "#334155",
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="lost_units" name={`Lost ${filters.unit}s`} fill="#f43f5e" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Transit Delay Distribution */}
              <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-200">
                  Transit Delay Distribution (Authoritative delay_minutes)
                </h3>
                <p className="mb-3 text-[11px] text-slate-400">
                  Operational On-Time includes ≤30m SLA grace; &gt;120m marks severe route failure
                </p>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.service?.delayBuckets || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="bucket" stroke="#94a3b8" fontSize={10} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderColor: "#334155",
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="deliveries_count" name="Deliveries" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Catalog Governance: Discontinued SKUs Ordered Post-Discontinuation (Q8) */}
            <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    Catalog Governance Audit · Discontinued SKUs Ordered After Discontinuation Date
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Systemic order-capture defect across SFA_MOBILE, ERP_WEB & PARTNER_API
                  </p>
                </div>
                {data.service?.discontinuedSummary && (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200">
                    <strong>
                      {data.service.discontinuedSummary.affected_active_outlets} /{" "}
                      {data.service.discontinuedSummary.total_active_outlets} active outlets
                    </strong>{" "}
                    affected ·{" "}
                    {Number(data.service.discontinuedSummary.post_disc_lines).toLocaleString()}{" "}
                    order lines (
                    {formatInrCompact(data.service.discontinuedSummary.post_disc_value_inr)})
                  </div>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                      <th className="pb-2">Outlet Code</th>
                      <th className="pb-2">Outlet Name</th>
                      <th className="pb-2">City · Region</th>
                      <th className="pb-2 text-right">Post-Disc Lines</th>
                      <th className="pb-2 text-right">Distinct Discontinued SKUs</th>
                      <th className="pb-2 text-right">Ordered Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {(data.service?.discontinuedTopOutlets || []).map(
                      (o: Record<string, unknown>) => (
                        <tr key={String(o.outlet_code)} className="hover:bg-slate-800/40">
                          <td className="py-2 font-mono text-sky-300">{String(o.outlet_code)}</td>
                          <td className="py-2 font-medium text-white">{String(o.outlet_name)}</td>
                          <td className="py-2 text-slate-400">
                            {String(o.city)} · {String(o.region_name)}
                          </td>
                          <td className="py-2 text-right font-mono text-slate-200">
                            {String(o.post_disc_lines)}
                          </td>
                          <td className="py-2 text-right font-mono text-slate-300">
                            {String(o.distinct_disc_skus)}
                          </td>
                          <td className="py-2 text-right font-mono font-semibold text-amber-300">
                            {formatInrCompact(Number(o.ordered_value_inr))}
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ===================== TAB 2: COLD CHAIN & EXPIRY ===================== */}
        {activeTab === "COLD_CHAIN" && (
          <div className="space-y-5">
            <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">
                    Monthly Temperature Excursions per 100 Chilled Deliveries
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Chilled delivery = order containing ≥1 chilled SKU (products.is_chilled = 1)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    askCopilot("Temperature excursions per hundred chilled deliveries, by month.")
                  }
                  className="text-xs text-sky-400 hover:underline"
                >
                  Query in Copilot →
                </button>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.coldChain?.monthlyTrend || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        borderColor: "#334155",
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar
                      dataKey="excursions_per_100"
                      name="Excursions per 100 Chilled Deliveries"
                      fill="#f59e0b"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
              <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-200">
                Warehouse Stock Ageing & Near-Expiry Exposure (Latest Snapshot: 29 Jun 2026)
              </h3>
              <p className="mb-3 text-[11px] text-slate-400">
                Cases by batch ageing bucket + 90+ day stock value at trade list price
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                      <th className="pb-2">Warehouse</th>
                      <th className="pb-2">Region</th>
                      <th className="pb-2 text-right">0–30d Cases</th>
                      <th className="pb-2 text-right">31–60d Cases</th>
                      <th className="pb-2 text-right">61–90d Cases</th>
                      <th className="pb-2 text-right">90+d Cases</th>
                      <th className="pb-2 text-right">90+d Value</th>
                      <th className="pb-2 text-right">Damaged/Blocked</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {(data.coldChain?.inventoryByWarehouse || []).map(
                      (w: Record<string, unknown>) => (
                        <tr key={String(w.warehouse_code)} className="hover:bg-slate-800/40">
                          <td className="py-2 font-medium text-white">
                            <span className="font-mono text-sky-300">
                              {String(w.warehouse_code)}
                            </span>{" "}
                            {String(w.warehouse_name)}
                          </td>
                          <td className="py-2 text-slate-400">{String(w.region_name)}</td>
                          <td className="py-2 text-right font-mono text-slate-300">
                            {Number(w.cases_0_30).toLocaleString()}
                          </td>
                          <td className="py-2 text-right font-mono text-slate-300">
                            {Number(w.cases_31_60).toLocaleString()}
                          </td>
                          <td className="py-2 text-right font-mono text-slate-300">
                            {Number(w.cases_61_90).toLocaleString()}
                          </td>
                          <td className="py-2 text-right font-mono font-semibold text-amber-300">
                            {Number(w.cases_90_plus).toLocaleString()}
                          </td>
                          <td className="py-2 text-right font-mono font-semibold text-rose-300">
                            {formatInrCompact(Number(w.value_90_plus_inr))}
                          </td>
                          <td className="py-2 text-right font-mono text-slate-400">
                            {Number(w.unsellable_cases).toLocaleString()}
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ===================== TAB 3: MONEY & CARRIERS ===================== */}
        {activeTab === "MONEY" && (
          <div className="space-y-5">
            {/* Financial Status Policy Toggles */}
            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-2.5 text-xs">
              <span className="font-semibold text-slate-300">Financial Accounting Toggles:</span>
              <label className="flex cursor-pointer items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(filters.includePendingReturns)}
                  onChange={(e) => updateFilter("includePendingReturns", e.target.checked)}
                  className="rounded border-slate-600 bg-slate-800 text-sky-500"
                />
                Include PENDING credit notes (default: APPROVED only; REJECTED always excluded)
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(filters.includeDisputedFreight)}
                  onChange={(e) => updateFilter("includeDisputedFreight", e.target.checked)}
                  className="rounded border-slate-600 bg-slate-800 text-sky-500"
                />
                Include DISPUTED carrier invoices (default: PAID + PENDING)
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {/* Carrier Billing Scorecard */}
              <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-sky-300">
                  Partner Logistics Carrier Billing & Detention Scorecard
                </h3>
                <p className="mb-3 text-[11px] text-slate-400">
                  Ingested from Partner API (:8088) — converted from paise to INR
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                        <th className="pb-2">Carrier</th>
                        <th className="pb-2">Mode · SLA</th>
                        <th className="pb-2 text-right">Billed Freight</th>
                        <th className="pb-2 text-right">Detention</th>
                        <th className="pb-2 text-right">Disputed %</th>
                        <th className="pb-2 text-right">₹/km</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {(data.money?.freightByCarrier || []).map((c: Record<string, unknown>) => (
                        <tr key={String(c.carrier_id)} className="hover:bg-slate-800/40">
                          <td className="py-2.5">
                            <span className="font-mono text-[11px] text-sky-300">
                              {String(c.carrier_id)}
                            </span>{" "}
                            <span className="font-medium text-white">{String(c.carrier_name)}</span>
                          </td>
                          <td className="py-2.5 text-slate-400">
                            {String(c.carrier_mode)} · {String(c.carrier_sla_hours)}h
                          </td>
                          <td className="py-2.5 text-right font-mono font-semibold text-emerald-300">
                            {formatInrCompact(Number(c.active_billed_inr))}
                          </td>
                          <td className="py-2.5 text-right font-mono text-slate-300">
                            {formatInrCompact(Number(c.detention_inr))}
                          </td>
                          <td className="py-2.5 text-right font-mono text-amber-300">
                            {Number(c.disputed_pct).toFixed(1)}%
                          </td>
                          <td className="py-2.5 text-right font-mono text-slate-300">
                            ₹{Number(c.avg_inr_per_km).toFixed(1)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Returns by Reason Code */}
              <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-rose-300">
                  Returns & Credit Notes by Reason Code
                </h3>
                <p className="mb-3 text-[11px] text-slate-400">
                  Quantities normalized with ABS(return_qty) across all upstream feeds
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                        <th className="pb-2">Reason Code</th>
                        <th className="pb-2 text-right">Notes</th>
                        <th className="pb-2 text-right">Returned Cases</th>
                        <th className="pb-2 text-right">Credit Value</th>
                        <th className="pb-2 text-right">Share %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {(data.money?.returnsByReason || []).map((r: Record<string, unknown>) => (
                        <tr key={String(r.return_reason_code)} className="hover:bg-slate-800/40">
                          <td className="py-2.5">
                            <span className="font-mono text-[11px] text-rose-300">
                              {String(r.return_reason_code)}
                            </span>{" "}
                            <span className="text-slate-200">{String(r.reason_label)}</span>
                          </td>
                          <td className="py-2.5 text-right font-mono text-slate-300">
                            {Number(r.credit_notes_count).toLocaleString()}
                          </td>
                          <td className="py-2.5 text-right font-mono text-slate-300">
                            {Number(r.return_cases).toLocaleString()}
                          </td>
                          <td className="py-2.5 text-right font-mono font-semibold text-rose-300">
                            {formatInrCompact(Number(r.credit_value_inr))}
                          </td>
                          <td className="py-2.5 text-right font-mono text-slate-300">
                            {Number(r.share_pct).toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================== TAB 4: SHELF PRICE POSITION (BAZAARPULSE) ===================== */}
        {activeTab === "PRICE" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-2.5 text-xs">
              <div className="text-slate-300">
                <strong>BazaarPulse Scrape Coverage:</strong> 1,137 unique listings across Mumbai,
                Bengaluru, Delhi & Chennai · 100.0% deterministic SKU match
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(filters.includeOutOfStockPrices)}
                  onChange={(e) => updateFilter("includeOutOfStockPrices", e.target.checked)}
                  className="rounded border-slate-600 bg-slate-800 text-sky-500"
                />
                Include &quot;Currently unavailable / Out of stock&quot; shelf listings
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              {/* Retailer Undercut Table */}
              <div className="xl:col-span-5 rounded-xl border border-slate-800 bg-[#111827] p-4">
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-sky-300">
                  Competitor Shelf Discounting by Retailer
                </h3>
                <p className="mb-3 text-[11px] text-slate-400">
                  Negative % indicates shelf selling price below Kestrel MRP
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                        <th className="pb-2">Retailer</th>
                        <th className="pb-2 text-right">In-Stock / Total</th>
                        <th className="pb-2 text-right">Avg vs MRP</th>
                        <th className="pb-2 text-right">Max Undercut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {(data.pricing?.byRetailer || []).map((rt: Record<string, unknown>) => (
                        <tr key={String(rt.retailer)} className="hover:bg-slate-800/40">
                          <td className="py-2.5 font-semibold text-white">{String(rt.retailer)}</td>
                          <td className="py-2.5 text-right font-mono text-slate-300">
                            {String(rt.in_stock_listings)} / {String(rt.total_listings)}
                          </td>
                          <td className="py-2.5 text-right font-mono font-semibold text-sky-300">
                            {rt.avg_gap_pct !== null ? `${rt.avg_gap_pct}%` : "—"}
                          </td>
                          <td className="py-2.5 text-right font-mono text-rose-400">
                            {rt.deepest_undercut_pct !== null ? `${rt.deepest_undercut_pct}%` : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Top 20 SKUs by Dispatch Value vs Lowest Competitor Price (LEFT JOIN) */}
              <div className="xl:col-span-7 rounded-xl border border-slate-800 bg-[#111827] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                      Top 20 SKUs by Dispatch Value vs Lowest Observed Shelf Price
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      LEFT JOIN preserves unmonitored Top-20 SKUs explicitly instead of silently
                      dropping them
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      askCopilot(
                        "For our top twenty SKUs by value, how does our MRP compare with the lowest observed competitor price in Mumbai?"
                      )
                    }
                    className="text-[11px] font-medium text-sky-400 hover:underline"
                  >
                    Run Mumbai Top-20 Query →
                  </button>
                </div>
                <div className="max-h-80 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-[#111827]">
                      <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                        <th className="pb-2">SKU · Product</th>
                        <th className="pb-2 text-right">Kestrel MRP</th>
                        <th className="pb-2 text-right">Lowest Shelf</th>
                        <th className="pb-2 text-right">Gap %</th>
                        <th className="pb-2 pl-3">Retailer · City</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {(data.pricing?.top20Skus || []).map((sk: Record<string, unknown>) => {
                        const unmonitored = sk.min_comp_price_inr === null;
                        return (
                          <tr key={String(sk.sku_code)} className="hover:bg-slate-800/40">
                            <td className="py-2 pr-2">
                              <span className="font-mono text-[11px] text-sky-300">
                                {String(sk.sku_code)}
                              </span>{" "}
                              <span className="text-slate-200">{String(sk.product_name)}</span>
                            </td>
                            <td className="py-2 text-right font-mono text-slate-300">
                              ₹{Number(sk.kestrel_mrp_inr).toFixed(0)}
                            </td>
                            <td className="py-2 text-right font-mono text-white">
                              {unmonitored ? (
                                <span className="text-slate-500">Unmonitored</span>
                              ) : (
                                `₹${Number(sk.min_comp_price_inr).toFixed(2)}`
                              )}
                            </td>
                            <td
                              className={`py-2 text-right font-mono font-semibold ${
                                unmonitored
                                  ? "text-slate-500"
                                  : Number(sk.min_gap_vs_mrp_pct) < -15
                                  ? "text-rose-400"
                                  : "text-emerald-300"
                              }`}
                            >
                              {unmonitored ? "—" : `${sk.min_gap_vs_mrp_pct}%`}
                            </td>
                            <td className="py-2 pl-3 text-slate-400">
                              {unmonitored
                                ? "No shelf listing in scope"
                                : `${sk.cheapest_retailer} (${sk.cheapest_city})`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Modals & Drawers */}
      <AiSettingsModal
        open={aiSettingsOpen}
        onClose={() => setAiSettingsOpen(false)}
        serverConfigured={Boolean(data.aiStatus?.configured)}
        serverProvider={data.aiStatus?.provider || null}
        serverModel={data.aiStatus?.defaultModel || null}
        onSaved={(cfg) => setAiConfig(cfg)}
      />

      <DqAuditDrawer
        open={dqOpen}
        onClose={() => setDqOpen(false)}
        rows={(data.dqAudit || []) as DqAuditRow[]}
      />

      <AskAnythingDrawer
        open={copilotOpen}
        onClose={() => setCopilotOpen(false)}
        filters={filters}
        aiConfig={aiConfig}
        hasAnyAiKey={hasAnyAiKey}
        onOpenAiSettings={() => setAiSettingsOpen(true)}
        initialQuestion={queuedQuestion}
        onConsumedInitialQuestion={() => setQueuedQuestion(null)}
      />
    </div>
  );
}
