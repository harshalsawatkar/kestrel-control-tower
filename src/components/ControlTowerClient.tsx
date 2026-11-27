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
import { motion } from "framer-motion";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faLayerGroup,
  faTruckFast,
  faSnowflake,
  faIndianRupeeSign,
  faTag,
  faShieldHalved,
  faSearch,
  faSpinner,
  faFileLines,
  faTriangleExclamation,
  faArrowTrendUp,
  faArrowTrendDown,
  faArrowRight,
  faCircleCheck,
  faSliders,
  faLock,
  faKey,
  faWarehouse,
  faStore,
  faRoute,
  faBolt,
} from "@fortawesome/free-solid-svg-icons";
import { PERIOD_RANGES, type GlobalFilters, type PeriodKey, type UnitMode } from "@/lib/types";
import { useAuth } from "@/lib/auth/context";
import { GoogleAccountMenu } from "./GoogleAccountMenu";
import { AdminSettingsDrawer } from "./AdminSettingsDrawer";
import { AccessRestrictedNotice } from "./AccessRestrictedNotice";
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
    return <span className="text-[11px] font-mono text-[#5f6368]">0.00 {suffix}</span>;
  }
  const good = invertGood ? !isPos : isPos;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ${
        good ? "bg-[#e6f4ea] text-[#1e8e3e]" : "bg-[#fce8e6] text-[#d93025]"
      }`}
    >
      <FontAwesomeIcon icon={isPos ? faArrowTrendUp : faArrowTrendDown} className="w-2.5 h-2.5" />
      {isPos ? "+" : ""}
      {delta.toFixed(2)} {suffix}
    </span>
  );
}

type ActiveTab = "OVERVIEW" | "SERVICE" | "COLD_CHAIN" | "MONEY" | "PRICE";

export function ControlTowerClient({ initialData }: { initialData: DashboardPayload }) {
  const { user, permissions } = useAuth();
  const [data, setData] = useState<DashboardPayload>(initialData);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("OVERVIEW");

  const [filters, setFilters] = useState<GlobalFilters>({
    period: "Q1_FY27",
    region: user.assignedRegion && !permissions.view_all_regions ? user.assignedRegion : "ALL",
    unit: user.preferredUnit === "eaches" ? "EACH" : "CASE",
    includePendingReturns: false,
    includeDisputedFreight: false,
    includeOutOfStockPrices: false,
  });

  const [aiConfig, setAiConfig] = useState<RuntimeAiConfig | undefined>(undefined);
  const [adminSettingsOpen, setAdminSettingsOpen] = useState(false);
  const [dqOpen, setDqOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [queuedQuestion, setQueuedQuestion] = useState<string | null>(null);

  const [briefText, setBriefText] = useState<string | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);

  // Sync persona preferences (e.g. Rakesh -> Eaches, Sanjay -> West)
  useEffect(() => {
    let changed = false;
    const nextFilters = { ...filters };

    if (!permissions.view_all_regions && user.assignedRegion && nextFilters.region !== user.assignedRegion) {
      nextFilters.region = user.assignedRegion;
      changed = true;
    }

    if (user.preferredUnit === "eaches" && nextFilters.unit !== "EACH") {
      nextFilters.unit = "EACH";
      changed = true;
    } else if (user.preferredUnit === "cases" && nextFilters.unit !== "CASE" && user.role !== "COMMERCIAL_LEAD") {
      nextFilters.unit = "CASE";
      changed = true;
    }

    if (changed) {
      setFilters(nextFilters);
      fetchDashboard(nextFilters);
    }
  }, [user.id, permissions.view_all_regions, user.assignedRegion, user.preferredUnit]);

  // Global Keyboard Shortcut: ⌘K / Ctrl+K opens Copilot
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCopilotOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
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
    // If region restricted, prevent changing away from assigned region
    if (key === "region" && !permissions.view_all_regions && user.assignedRegion && val !== user.assignedRegion) {
      return;
    }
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

  interface NavTabItem {
    id: ActiveTab;
    label: string;
    icon: typeof faLayerGroup;
    restricted?: boolean;
  }

  const navigationTabs: NavTabItem[] = [
    { id: "OVERVIEW", label: "Command Center", icon: faLayerGroup },
    { id: "SERVICE", label: "1. Service & Catalog", icon: faTruckFast },
    { id: "COLD_CHAIN", label: "2. Cold Chain & Expiry", icon: faSnowflake },
    { id: "MONEY", label: "3. Money & Carriers", icon: faIndianRupeeSign, restricted: !permissions.view_financial_leakage },
    { id: "PRICE", label: "4. Shelf Price (BazaarPulse)", icon: faTag, restricted: !permissions.view_competitor_pricing },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafd] text-[#202124]">
      {/* Google Workspace Header Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#dadce0] shadow-xs">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-2.5 lg:px-6">
          {/* Brand & Identity */}
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-lg bg-[#1a73e8] text-white flex items-center justify-center font-bold text-sm shadow-xs">
              K
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-sm font-semibold tracking-tight text-[#202124]">
                  Kestrel Control Tower
                </h1>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#e8f0fe] text-[#1a73e8] font-medium hidden sm:inline">
                  Q1 FY27
                </span>
                {loading && <FontAwesomeIcon icon={faSpinner} className="w-3 h-3 text-[#1a73e8] animate-spin" />}
              </div>
              <div className="text-[11px] text-[#5f6368] hidden md:block">
                <span>Food & Grocery Supply Chain</span>
                {activeRegionObj && (
                  <span className="ml-1.5 text-[#1a73e8] font-medium">
                    · RM: {activeRegionObj.regional_manager} ({activeRegionObj.hq_city})
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Centered Google Search / Copilot Pill Bar */}
          <button
            type="button"
            onClick={() => askCopilot()}
            className="hidden md:flex items-center space-x-2.5 w-full max-w-md px-4 py-2 rounded-full bg-[#f1f3f4] hover:bg-[#e8eaed] text-[#5f6368] hover:text-[#202124] transition-all text-xs border border-transparent hover:border-[#dadce0] cursor-pointer"
          >
            <FontAwesomeIcon icon={faSearch} className="w-3.5 h-3.5 text-[#5f6368]" />
            <span className="flex-1 text-left truncate">Search outlets, routes, or ask plain English questions...</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-[#dadce0] text-[10px] font-mono text-[#80868b] shadow-2xs">⌘K</kbd>
          </button>

          {/* Operational Controls & Profile Avatar */}
          <div className="flex items-center space-x-2">
            {/* Period Selector */}
            <select
              aria-label="Select Period"
              value={filters.period}
              onChange={(e) => updateFilter("period", e.target.value as PeriodKey)}
              className="rounded-lg border border-[#dadce0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#202124] focus:outline-none focus:ring-2 focus:ring-[#1a73e8] cursor-pointer shadow-2xs"
            >
              {Object.values(PERIOD_RANGES).map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>

            {/* Region Selector (with RBAC enforcement) */}
            <div className="relative">
              <select
                aria-label="Select Region"
                value={filters.region}
                disabled={!permissions.view_all_regions && Boolean(user.assignedRegion)}
                onChange={(e) => updateFilter("region", e.target.value)}
                className={`rounded-lg border border-[#dadce0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#202124] focus:outline-none focus:ring-2 focus:ring-[#1a73e8] cursor-pointer shadow-2xs ${
                  !permissions.view_all_regions ? "opacity-90 bg-[#f8fafd] cursor-not-allowed pr-6" : ""
                }`}
              >
                {permissions.view_all_regions && <option value="ALL">All India (5 Regions)</option>}
                {regions.map((r) => (
                  <option key={r.region_name} value={r.region_name}>
                    {r.region_name} ({r.regional_manager})
                  </option>
                ))}
              </select>
              {!permissions.view_all_regions && (
                <FontAwesomeIcon icon={faLock} className="w-2.5 h-2.5 text-[#80868b] absolute right-2 top-2.5 pointer-events-none" />
              )}
            </div>

            {/* Cases <-> Eaches Toggle (Rakesh vs Divya) */}
            <div className="flex items-center rounded-lg border border-[#dadce0] bg-[#f1f3f4] p-0.5 text-xs shadow-2xs">
              {(["CASE", "EACH"] as UnitMode[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => updateFilter("unit", u)}
                  className={`rounded-md px-2.5 py-1 font-semibold transition cursor-pointer ${
                    filters.unit === u
                      ? "bg-white text-[#1a73e8] shadow-xs"
                      : "text-[#5f6368] hover:text-[#202124]"
                  }`}
                >
                  {u === "CASE" ? "Cases (Ops)" : "Eaches (Sales)"}
                </button>
              ))}
            </div>

            {/* DQ Audit Ledger Badge */}
            <button
              type="button"
              onClick={() => setDqOpen(true)}
              className="flex items-center space-x-1.5 rounded-lg border border-[#feefc3] bg-[#fef7e0] px-2.5 py-1.5 text-xs font-semibold text-[#e37400] hover:bg-[#feefc3] transition-colors cursor-pointer shadow-2xs"
            >
              <FontAwesomeIcon icon={faShieldHalved} className="w-3 h-3 text-[#e37400]" />
              <span className="hidden sm:inline">{(data.dqAudit || []).length} DQ Caveats</span>
            </button>

            {/* Google Profile Avatar Dropdown Menu */}
            <GoogleAccountMenu onOpenSettings={() => setAdminSettingsOpen(true)} />
          </div>
        </div>

        {/* Navigation Sub-Bar (Material Tabs with Framer Motion) */}
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 overflow-x-auto border-t border-[#f1f3f4] px-4 lg:px-6 bg-white">
          <nav className="flex items-center gap-1 py-1.5 text-xs">
            {navigationTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as ActiveTab)}
                  className={`relative flex items-center space-x-2 px-3.5 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? "text-[#1a73e8] font-semibold"
                      : "text-[#5f6368] hover:text-[#202124] hover:bg-[#f1f3f4]"
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="activeTabBadge"
                      className="absolute inset-0 bg-[#e8f0fe] rounded-lg -z-10"
                      transition={{ type: "spring", stiffness: 350, damping: 30 }}
                    />
                  )}
                  <FontAwesomeIcon icon={tab.icon} className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {tab.restricted && (
                    <FontAwesomeIcon icon={faLock} className="w-2.5 h-2.5 text-[#80868b] ml-0.5" />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={generateExecutiveBrief}
            disabled={briefLoading}
            className="my-1 flex shrink-0 items-center space-x-1.5 rounded-lg border border-[#dadce0] bg-white px-3 py-1 text-xs font-semibold text-[#1a73e8] hover:bg-[#f8fafd] disabled:opacity-50 transition-colors cursor-pointer shadow-2xs"
          >
            {briefLoading ? (
              <FontAwesomeIcon icon={faSpinner} className="w-3 h-3 animate-spin text-[#1a73e8]" />
            ) : (
              <FontAwesomeIcon icon={faFileLines} className="w-3 h-3 text-[#1a73e8]" />
            )}
            <span>60s AI Morning Brief</span>
          </button>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 space-y-5 px-4 py-5 lg:px-6">
        {/* On-Demand AI Executive Brief Panel */}
        {(briefText || briefError) && (
          <div className="rounded-2xl border border-[#d2e3fc] bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-[#1a73e8]">
                <FontAwesomeIcon icon={faBolt} className="w-3.5 h-3.5" />
                <span>Executive Risk Brief · {data.meta?.periodRange?.label} · {filters.region}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBriefText(null);
                  setBriefError(null);
                }}
                className="text-xs text-[#5f6368] hover:text-[#202124] cursor-pointer"
              >
                Dismiss
              </button>
            </div>
            {briefError ? (
              <div className="flex items-center justify-between text-xs text-[#d93025] p-3 bg-[#fce8e6] rounded-xl">
                <span>{briefError}</span>
              </div>
            ) : (
              briefText && <MarkdownLite content={briefText} />
            )}
          </div>
        )}

        {/* 6-Card Executive KPI Strip (Always visible) */}
        <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {/* 1. Fill Rate */}
          <div className="rounded-2xl border border-[#dadce0] bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#5f6368] uppercase tracking-wider">
              <span>Fill Rate ({filters.unit}s)</span>
              <DeltaPill delta={kpis.fillRateDeltaPts} />
            </div>
            <div className="mt-1.5 text-2xl font-bold tracking-tight text-[#202124]">
              {kpis.fillRatePct.toFixed(2)}%
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-[#5f6368] border-t border-[#f1f3f4] pt-1.5 font-medium">
              <span>Cases: {kpis.caseFillRatePct}%</span>
              <span>Eaches: {kpis.eachFillRatePct}%</span>
            </div>
          </div>

          {/* 2. Operational OTIF */}
          <div className="rounded-2xl border border-[#dadce0] bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#5f6368] uppercase tracking-wider">
              <span>Operational OTIF</span>
              <DeltaPill delta={kpis.otifDeltaPts} />
            </div>
            <div className="mt-1.5 text-2xl font-bold tracking-tight text-[#202124]">
              {kpis.otifPct.toFixed(2)}%
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-[#5f6368] border-t border-[#f1f3f4] pt-1.5 font-medium">
              <span>On-Time ≤30m: {kpis.onTimePct}%</span>
              <span>Full: {kpis.inFullPct}%</span>
            </div>
          </div>

          {/* 3. Cold Chain Excursions */}
          <div className="rounded-2xl border border-[#dadce0] bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#5f6368] uppercase tracking-wider">
              <span>Chilled Excursions</span>
              <DeltaPill delta={kpis.chilledExcursionsDelta} suffix="/100" invertGood />
            </div>
            <div className="mt-1.5 text-2xl font-bold tracking-tight text-[#e37400]">
              {kpis.chilledExcursionsPer100.toFixed(2)}
              <span className="ml-1 text-xs font-normal text-[#5f6368]">/ 100</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-[#5f6368] border-t border-[#f1f3f4] pt-1.5 font-medium">
              <span>Non-reefer: {kpis.reeferMismatchCount.toLocaleString()}</span>
              <span>Risk: {formatInrCompact(kpis.nearExpiryValueInr)}</span>
            </div>
          </div>

          {/* 4. Freight / Delivered Case */}
          <div className="rounded-2xl border border-[#dadce0] bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#5f6368] uppercase tracking-wider">
              <span>Freight / Deliv. Case</span>
              <DeltaPill delta={kpis.freightPerCaseDeltaInr} suffix="₹" invertGood />
            </div>
            <div className="mt-1.5 text-2xl font-bold tracking-tight text-[#202124]">
              ₹{kpis.freightPerCaseInr.toFixed(2)}
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-[#5f6368] border-t border-[#f1f3f4] pt-1.5 font-medium">
              <span>Total: {formatInrCompact(kpis.totalFreightInr)}</span>
              <span>Detention: {formatInrCompact(kpis.totalDetentionInr)}</span>
            </div>
          </div>

          {/* 5. Returns & Credit Notes Leakage */}
          <div className="rounded-2xl border border-[#dadce0] bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#5f6368] uppercase tracking-wider">
              <span>Returns % Dispatch</span>
              <DeltaPill delta={kpis.returnsPctDeltaPts} invertGood />
            </div>
            <div className="mt-1.5 text-2xl font-bold tracking-tight text-[#d93025]">
              {kpis.returnsPctOfDispatch.toFixed(2)}%
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-[#5f6368] border-t border-[#f1f3f4] pt-1.5 font-medium">
              <span>Credits: {formatInrCompact(kpis.totalReturnsInr)}</span>
              <span>Cold: {formatInrCompact(kpis.coldChainReturnsInr)}</span>
            </div>
          </div>

          {/* 6. Shelf Price Gap vs MRP */}
          <div className="rounded-2xl border border-[#dadce0] bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#5f6368] uppercase tracking-wider">
              <span>Shelf Price vs MRP</span>
              <span className="rounded-full bg-[#e8f0fe] px-1.5 py-0.5 font-mono text-[10px] text-[#1a73e8] font-semibold">
                {kpis.monitoredSkusCount} SKUs
              </span>
            </div>
            <div className="mt-1.5 text-2xl font-bold tracking-tight text-[#1a73e8]">
              {kpis.avgPriceGapVsMrpPct !== null ? `${kpis.avgPriceGapVsMrpPct}%` : "N/A"}
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-[#5f6368] border-t border-[#f1f3f4] pt-1.5 font-medium">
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
              <div className="rounded-2xl border border-[#dadce0] bg-white p-5 shadow-2xs">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#d93025]">
                      Worst Performing Outlets · {filters.unit} Fill Rate
                    </h2>
                    <p className="text-[11px] text-[#5f6368]">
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
                    className="text-[11px] font-semibold text-[#1a73e8] hover:underline cursor-pointer"
                  >
                    Investigate in Copilot →
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#dadce0] bg-[#f8fafd] text-[11px] text-[#5f6368]">
                        <th className="py-2 px-2.5 font-semibold">Outlet</th>
                        <th className="py-2 px-2.5 font-semibold">City · Ch</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Orders</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Fill %</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Short Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f3f4]">
                      {(wp.outlets || []).map((o: Record<string, unknown>) => (
                        <tr key={String(o.outlet_code)} className="hover:bg-[#f8fafd] transition-colors">
                          <td className="py-2 px-2.5">
                            <span className="font-mono text-[11px] text-[#1a73e8] font-medium">
                              {String(o.outlet_code)}
                            </span>{" "}
                            <span className="font-semibold text-[#202124]">
                              {String(o.outlet_name)}
                            </span>
                          </td>
                          <td className="py-2 px-2.5 text-[#5f6368]">
                            {String(o.city)} · {String(o.channel)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono text-[#3c4043]">
                            {String(o.orders_count)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono font-bold text-[#d93025]">
                            {Number(o.fill_rate_pct).toFixed(2)}%
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono text-[#3c4043]">
                            {formatInrCompact(Number(o.short_value_inr))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Panel 2: Worst Routes (>2h Late) + Systemic Breach Banner */}
              <div className="rounded-2xl border border-[#dadce0] bg-white p-5 shadow-2xs">
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#e37400]">
                      Worst Delivery Routes · Severe Delays (&gt;2h Late)
                    </h2>
                    <p className="text-[11px] text-[#5f6368]">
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
                    className="text-[11px] font-semibold text-[#1a73e8] hover:underline cursor-pointer"
                  >
                    Diagnose Routes →
                  </button>
                </div>

                {wp.routesBreachSummary && (
                  <div className="mb-2.5 flex items-center gap-2 rounded-xl border border-[#feefc3] bg-[#fef7e0] px-3.5 py-2 text-[11px] text-[#e37400]">
                    <FontAwesomeIcon icon={faTriangleExclamation} className="w-3.5 h-3.5 shrink-0 text-[#e37400]" />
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
                      <tr className="border-b border-[#dadce0] bg-[#f8fafd] text-[11px] text-[#5f6368]">
                        <th className="py-2 px-2.5 font-semibold">Route</th>
                        <th className="py-2 px-2.5 font-semibold">DC · Region</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Dispatches</th>
                        <th className="py-2 px-2.5 text-right font-semibold">&gt;2h Late %</th>
                        <th className="py-2 px-2.5 text-right font-semibold">OTIF %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f3f4]">
                      {(wp.routes || []).map((rt: Record<string, unknown>) => (
                        <tr key={String(rt.route_code)} className="hover:bg-[#f8fafd] transition-colors">
                          <td className="py-2 px-2.5">
                            <span className="font-mono text-[11px] text-[#e37400] font-medium">
                              {String(rt.route_code)}
                            </span>{" "}
                            <span className="text-[#202124] font-medium">{String(rt.route_name)}</span>
                          </td>
                          <td className="py-2 px-2.5 text-[#5f6368]">
                            {String(rt.warehouse_code)} · {String(rt.region_name)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono text-[#3c4043]">
                            {String(rt.deliveries_count)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono font-bold text-[#e37400]">
                            {Number(rt.late_gt_2h_pct).toFixed(1)}%
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono text-[#3c4043]">
                            {Number(rt.otif_pct).toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Panel 3: Distribution Centres Scorecard */}
              <div className="rounded-2xl border border-[#dadce0] bg-white p-5 shadow-2xs">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#1a73e8]">
                      Distribution Centre Scorecard (Service · Cold Chain · Freight ₹/Case)
                    </h2>
                    <p className="text-[11px] text-[#5f6368]">
                      Reconciles Case Fill, Each Fill, Operational OTIF, Excursions & Freight
                    </p>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#dadce0] bg-[#f8fafd] text-[11px] text-[#5f6368]">
                        <th className="py-2 px-2.5 font-semibold">Warehouse</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Case Fill</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Each Fill</th>
                        <th className="py-2 px-2.5 text-right font-semibold">OTIF %</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Exc/100</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Freight/Case</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f3f4]">
                      {(wp.warehouses || []).map((w: Record<string, unknown>) => (
                        <tr key={String(w.warehouse_code)} className="hover:bg-[#f8fafd] transition-colors">
                          <td className="py-2 px-2.5">
                            <span className="font-mono text-[11px] text-[#1a73e8] font-medium">
                              {String(w.warehouse_code)}
                            </span>{" "}
                            <span className="font-semibold text-[#202124]">
                              {String(w.warehouse_name)}
                            </span>
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono text-[#202124]">
                            {Number(w.case_fill_rate_pct).toFixed(2)}%
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono text-[#5f6368]">
                            {Number(w.each_fill_rate_pct).toFixed(2)}%
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono font-semibold text-[#1a73e8]">
                            {Number(w.otif_pct).toFixed(2)}%
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono text-[#e37400]">
                            {Number(w.excursions_per_100_chilled || 0).toFixed(2)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono font-semibold text-[#1e8e3e]">
                            ₹{Number(w.freight_per_case_inr || 0).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Panel 4: Category Financial Leakage */}
              <div className="rounded-2xl border border-[#dadce0] bg-white p-5 shadow-2xs">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#1e8e3e]">
                      Category Margin Leakage · Credit Notes vs Dispatch
                    </h2>
                    <p className="text-[11px] text-[#5f6368]">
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
                    className="text-[11px] font-semibold text-[#1a73e8] hover:underline cursor-pointer"
                  >
                    Drill into Returns →
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#dadce0] bg-[#f8fafd] text-[11px] text-[#5f6368]">
                        <th className="py-2 px-2.5 font-semibold">Category</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Dispatch Value</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Returns Value</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Leakage %</th>
                        <th className="py-2 px-2.5 font-semibold pl-3">Top Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f3f4]">
                      {(wp.categories || []).map((c: Record<string, unknown>) => (
                        <tr key={String(c.category)} className="hover:bg-[#f8fafd] transition-colors">
                          <td className="py-2 px-2.5 font-semibold text-[#202124]">{String(c.category)}</td>
                          <td className="py-2 px-2.5 text-right font-mono text-[#3c4043]">
                            {formatInrCompact(Number(c.dispatch_value_inr))}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono font-semibold text-[#d93025]">
                            {formatInrCompact(Number(c.returns_value_inr))}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono font-bold text-[#d93025]">
                            {Number(c.returns_pct_of_dispatch).toFixed(2)}%
                          </td>
                          <td className="py-2 px-2.5 pl-3 text-[#3c4043]">{String(c.leading_reason)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Regional Manager Comparison + 18m Trend */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              <div className="xl:col-span-5 rounded-2xl border border-[#dadce0] bg-white p-5 shadow-2xs">
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-[#202124]">
                  Regional Performance Matrix ({data.meta?.periodRange?.label})
                </h3>
                <p className="mb-3 text-[11px] text-[#5f6368]">
                  Click any region to filter the entire Control Tower for that Regional Manager
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#dadce0] bg-[#f8fafd] text-[11px] text-[#5f6368]">
                        <th className="py-2 px-2.5 font-semibold">Region · RM</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Case Fill</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Each Fill</th>
                        <th className="py-2 px-2.5 text-right font-semibold">OTIF %</th>
                        <th className="py-2 px-2.5 text-right font-semibold">&gt;2h Late</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f3f4]">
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
                            className={`cursor-pointer transition-colors ${
                              selected ? "bg-[#e8f0fe]" : "hover:bg-[#f8fafd]"
                            }`}
                          >
                            <td className="py-2.5 px-2.5">
                              <div className="font-semibold text-[#202124]">
                                {String(rg.region_name)}
                              </div>
                              <div className="text-[10px] text-[#5f6368]">
                                {String(rg.regional_manager)}
                              </div>
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-mono text-[#202124]">
                              {Number(rg.case_fill_rate_pct).toFixed(2)}%
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-mono text-[#5f6368]">
                              {Number(rg.each_fill_rate_pct).toFixed(2)}%
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-mono font-bold text-[#1a73e8]">
                              {Number(rg.otif_pct).toFixed(2)}%
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-mono text-[#e37400]">
                              {Number(rg.late_gt_2h_pct).toFixed(1)}%
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="xl:col-span-7 rounded-2xl border border-[#dadce0] bg-white p-5 shadow-2xs">
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-[#202124]">
                  18-Month Service Trajectory (Case Fill % · Each Fill % · Operational OTIF %)
                </h3>
                <p className="mb-3 text-[11px] text-[#5f6368]">
                  Jan 2025 – Jun 2026 ({filters.region === "ALL" ? "All India" : filters.region})
                </p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.service?.monthlyTrend || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
                      <XAxis dataKey="month" stroke="#5f6368" fontSize={11} />
                      <YAxis stroke="#5f6368" fontSize={11} domain={[40, 100]} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#ffffff",
                          borderColor: "#dadce0",
                          borderRadius: "12px",
                          boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                          fontSize: 12,
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line
                        type="monotone"
                        dataKey="case_fill_rate_pct"
                        name="Case Fill %"
                        stroke="#1a73e8"
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="each_fill_rate_pct"
                        name="Each Fill %"
                        stroke="#9334ea"
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="otif_pct"
                        name="Operational OTIF %"
                        stroke="#1e8e3e"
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

        {/* ===================== TAB 1: SERVICE & CATALOG LENS ===================== */}
        {activeTab === "SERVICE" && (
          <div className="space-y-5">
            {/* Discontinued SKU Order Audit (KP-4402) */}
            <div className="rounded-2xl border border-[#dadce0] bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#d93025]">
                    Discontinued SKU Orders Post-Cutoff (Catalog Validation Bug KP-4402)
                  </h3>
                  <p className="text-[11px] text-[#5f6368]">
                    Outlets ordering SKUs after their official discontinuation date. Every single active outlet breached this rule due to missing mobile app catalog validation.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    askCopilot(
                      "Which outlets ordered a discontinued SKU after its discontinuation date?"
                    )
                  }
                  className="text-[11px] font-semibold text-[#1a73e8] hover:underline cursor-pointer"
                >
                  Analyze in Copilot →
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#dadce0] bg-[#f8fafd] text-[11px] text-[#5f6368]">
                      <th className="py-2 px-2.5 font-semibold">SKU Code</th>
                      <th className="py-2 px-2.5 font-semibold">Product Name</th>
                      <th className="py-2 px-2.5 font-semibold">Category</th>
                      <th className="py-2 px-2.5 font-semibold">Discontinued Date</th>
                      <th className="py-2 px-2.5 text-right font-semibold">Post-Cutoff Lines</th>
                      <th className="py-2 px-2.5 text-right font-semibold">Ordered Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f3f4]">
                    {(data.service?.discontinuedOrders || []).map((d: Record<string, unknown>) => (
                      <tr key={String(d.sku_code)} className="hover:bg-[#f8fafd] transition-colors">
                        <td className="py-2 px-2.5 font-mono text-[11px] text-[#1a73e8] font-medium">
                          {String(d.sku_code)}
                        </td>
                        <td className="py-2 px-2.5 font-semibold text-[#202124]">{String(d.product_name)}</td>
                        <td className="py-2 px-2.5 text-[#5f6368]">{String(d.category)}</td>
                        <td className="py-2 px-2.5 font-mono text-[#d93025]">{String(d.discontinued_date)}</td>
                        <td className="py-2 px-2.5 text-right font-mono font-bold text-[#d93025]">
                          {Number(d.lines_ordered_post_discontinuation).toLocaleString()}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono font-semibold text-[#202124]">
                          {formatInrCompact(Number(d.ordered_value_inr))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ===================== TAB 2: COLD CHAIN & EXPIRY LENS ===================== */}
        {activeTab === "COLD_CHAIN" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {/* Excursion Trend */}
              <div className="rounded-2xl border border-[#dadce0] bg-white p-5 shadow-2xs">
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-[#202124]">
                  Monthly Chilled Excursions per 100 Deliveries
                </h3>
                <p className="mb-3 text-[11px] text-[#5f6368]">
                  Historical rate over 18 months · Breaches logged when temp &gt; 8°C for &gt; 30 mins
                </p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.coldChain?.monthlyExcursions || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
                      <XAxis dataKey="month" stroke="#5f6368" fontSize={11} />
                      <YAxis stroke="#5f6368" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#ffffff",
                          borderColor: "#dadce0",
                          borderRadius: "12px",
                          boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                          fontSize: 12,
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="excursions_per_100"
                        name="Excursions / 100"
                        stroke="#e37400"
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Warehouse Excursions Breakdown */}
              <div className="rounded-2xl border border-[#dadce0] bg-white p-5 shadow-2xs">
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-[#202124]">
                  DC Cold Chain Risk Matrix
                </h3>
                <p className="mb-3 text-[11px] text-[#5f6368]">
                  Excursions and reefer mismatches by distribution warehouse
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#dadce0] bg-[#f8fafd] text-[11px] text-[#5f6368]">
                        <th className="py-2 px-2.5 font-semibold">DC Code</th>
                        <th className="py-2 px-2.5 font-semibold">Warehouse Name</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Chilled Drops</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Excursions</th>
                        <th className="py-2 px-2.5 text-right font-semibold">Rate / 100</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f1f3f4]">
                      {(data.coldChain?.byWarehouse || []).map((w: Record<string, unknown>) => (
                        <tr key={String(w.warehouse_code)} className="hover:bg-[#f8fafd] transition-colors">
                          <td className="py-2 px-2.5 font-mono text-[11px] text-[#1a73e8] font-medium">
                            {String(w.warehouse_code)}
                          </td>
                          <td className="py-2 px-2.5 font-semibold text-[#202124]">{String(w.warehouse_name)}</td>
                          <td className="py-2 px-2.5 text-right font-mono text-[#3c4043]">
                            {Number(w.chilled_deliveries).toLocaleString()}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono text-[#e37400] font-semibold">
                            {Number(w.excursions_count).toLocaleString()}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono font-bold text-[#e37400]">
                            {Number(w.excursions_per_100).toFixed(2)}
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

        {/* ===================== TAB 3: MONEY & CARRIERS LENS (RBAC Guarded) ===================== */}
        {activeTab === "MONEY" && (
          <>
            {!permissions.view_financial_leakage ? (
              <AccessRestrictedNotice
                moduleName="Carrier Freight & Financial Leakage"
                requiredPermission="view_financial_leakage"
                onOpenSettings={() => setAdminSettingsOpen(true)}
              />
            ) : (
              <div className="space-y-5">
                <div className="rounded-2xl border border-[#dadce0] bg-white p-5 shadow-2xs">
                  <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-[#202124]">
                    Carrier Freight Performance & Detention Overcharges
                  </h3>
                  <p className="mb-3 text-[11px] text-[#5f6368]">
                    Invoiced amounts via Partner Logistics API across 5 freight carriers
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#dadce0] bg-[#f8fafd] text-[11px] text-[#5f6368]">
                          <th className="py-2 px-2.5 font-semibold">Carrier Name</th>
                          <th className="py-2 px-2.5 text-right font-semibold">Invoices</th>
                          <th className="py-2 px-2.5 text-right font-semibold">Base Freight</th>
                          <th className="py-2 px-2.5 text-right font-semibold">Fuel Surcharge</th>
                          <th className="py-2 px-2.5 text-right font-semibold">Detention Fees</th>
                          <th className="py-2 px-2.5 text-right font-semibold">Total ₹</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f1f3f4]">
                        {(data.money?.carrierBreakdown || []).map((c: Record<string, unknown>) => (
                          <tr key={String(c.carrier_name)} className="hover:bg-[#f8fafd] transition-colors">
                            <td className="py-2 px-2.5 font-semibold text-[#202124]">{String(c.carrier_name)}</td>
                            <td className="py-2 px-2.5 text-right font-mono text-[#3c4043]">
                              {Number(c.invoices_count).toLocaleString()}
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono text-[#3c4043]">
                              {formatInrCompact(Number(c.base_charge_inr))}
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono text-[#5f6368]">
                              {formatInrCompact(Number(c.fuel_surcharge_inr))}
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono font-semibold text-[#d93025]">
                              {formatInrCompact(Number(c.detention_charge_inr))}
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono font-bold text-[#1a73e8]">
                              {formatInrCompact(Number(c.total_charge_inr))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* ===================== TAB 4: COMPETITOR PRICE LENS (RBAC Guarded) ===================== */}
        {activeTab === "PRICE" && (
          <>
            {!permissions.view_competitor_pricing ? (
              <AccessRestrictedNotice
                moduleName="BazaarPulse Competitor Shelf Pricing"
                requiredPermission="view_competitor_pricing"
                onOpenSettings={() => setAdminSettingsOpen(true)}
              />
            ) : (
              <div className="space-y-5">
                <div className="rounded-2xl border border-[#dadce0] bg-white p-5 shadow-2xs">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#1a73e8]">
                        Top 20 Value SKUs · Kestrel MRP vs BazaarPulse Mumbai Shelf Prices
                      </h3>
                      <p className="text-[11px] text-[#5f6368]">
                        Automated crawl replacing the analyst WhatsApp screenshots. Illustrative question Q6 resolution.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        askCopilot(
                          "For our top twenty SKUs by value, how does our MRP compare with the lowest observed competitor price in Mumbai?"
                        )
                      }
                      className="text-[11px] font-semibold text-[#1a73e8] hover:underline cursor-pointer"
                    >
                      Compare in Copilot →
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#dadce0] bg-[#f8fafd] text-[11px] text-[#5f6368]">
                          <th className="py-2 px-2.5 font-semibold">SKU Code</th>
                          <th className="py-2 px-2.5 font-semibold">Product Name</th>
                          <th className="py-2 px-2.5 font-semibold">Category</th>
                          <th className="py-2 px-2.5 text-right font-semibold">MRP ₹</th>
                          <th className="py-2 px-2.5 text-right font-semibold">Lowest Shelf ₹</th>
                          <th className="py-2 px-2.5 text-right font-semibold">Discount Gap %</th>
                          <th className="py-2 px-2.5 font-semibold pl-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f1f3f4]">
                        {(data.price?.top20Mumbai || []).map((p: Record<string, unknown>) => {
                          const gap = p.discount_gap_pct !== null ? Number(p.discount_gap_pct) : null;
                          return (
                            <tr key={String(p.sku_code)} className="hover:bg-[#f8fafd] transition-colors">
                              <td className="py-2 px-2.5 font-mono text-[11px] text-[#1a73e8] font-medium">
                                {String(p.sku_code)}
                              </td>
                              <td className="py-2 px-2.5 font-semibold text-[#202124]">{String(p.product_name)}</td>
                              <td className="py-2 px-2.5 text-[#5f6368]">{String(p.category)}</td>
                              <td className="py-2 px-2.5 text-right font-mono font-medium text-[#202124]">
                                ₹{Number(p.mrp_inr).toFixed(2)}
                              </td>
                              <td className="py-2 px-2.5 text-right font-mono font-semibold text-[#1a73e8]">
                                {p.lowest_shelf_price_inr !== null ? `₹${Number(p.lowest_shelf_price_inr).toFixed(2)}` : "—"}
                              </td>
                              <td className="py-2 px-2.5 text-right font-mono font-bold text-[#e37400]">
                                {gap !== null ? `${gap.toFixed(1)}%` : "N/A"}
                              </td>
                              <td className="py-2 px-2.5 pl-3">
                                {p.lowest_shelf_price_inr !== null ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#e6f4ea] text-[#1e8e3e]">
                                    Monitored
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#f1f3f4] text-[#5f6368]">
                                    Unmonitored in Mumbai
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Slide-Over Drawers */}
      <AskAnythingDrawer
        open={copilotOpen}
        onClose={() => setCopilotOpen(false)}
        filters={filters}
        aiConfig={aiConfig}
        hasAnyAiKey={hasAnyAiKey}
        onOpenAiSettings={() => setAdminSettingsOpen(true)}
        initialQuestion={queuedQuestion}
        onConsumedInitialQuestion={() => setQueuedQuestion(null)}
      />

      <DqAuditDrawer
        open={dqOpen}
        onClose={() => setDqOpen(false)}
        rows={data.dqAudit || []}
      />

      <AdminSettingsDrawer
        isOpen={adminSettingsOpen}
        onClose={() => setAdminSettingsOpen(false)}
      />
    </div>
  );
}
