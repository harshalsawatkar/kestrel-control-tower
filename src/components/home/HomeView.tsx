"use client";

import React, { useState, useEffect, useCallback } from "react";
import type { GlobalFilters } from "@/lib/types";
import { useAuth } from "@/lib/auth/context";
import type { RuntimeAiConfig } from "@/lib/ai/model";
import { loadStoredAiConfig } from "@/lib/ai/storage";
import type { WindowDisplayMode } from "@/components/ui";
import type { ActiveLensTab, DashboardPayload, DqAuditRow, RegionMetaRow } from "./types";
import { TopNavbar } from "./layout/TopNavbar";
import { NavigationDrawer } from "./layout/NavigationDrawer";
import { CopilotFloatingDock } from "./copilot/CopilotFloatingDock";
import { ExecutiveBriefBanner } from "./sections/ExecutiveBriefBanner";
import { ExecutiveKpiStrip } from "./sections/ExecutiveKpiStrip";
import { OverviewLens } from "./sections/OverviewLens";
import { ServiceCatalogLens } from "./sections/ServiceCatalogLens";
import { ColdChainLens } from "./sections/ColdChainLens";
import { MoneyCarriersLens } from "./sections/MoneyCarriersLens";
import { ShelfPriceLens } from "./sections/ShelfPriceLens";
import { DqGovernanceDrawer } from "./drawers/DqGovernanceDrawer";
import { AdminIamDrawer } from "./drawers/AdminIamDrawer";

export interface HomeViewProps {
  initialData: DashboardPayload;
}

export function HomeView({ initialData }: HomeViewProps) {
  const { user, permissions } = useAuth();
  const [data, setData] = useState<DashboardPayload>(initialData);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveLensTab>("OVERVIEW");
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);

  const [filters, setFilters] = useState<GlobalFilters>({
    period: "Q1_FY27",
    region: user.assignedRegion && !permissions.view_all_regions ? user.assignedRegion : "ALL",
    unit: user.preferredUnit === "eaches" ? "EACH" : "CASE",
    includePendingReturns: false,
    includeDisputedFreight: false,
    includeOutOfStockPrices: false,
  });

  const [aiConfig, setAiConfig] = useState<RuntimeAiConfig | undefined>(undefined);
  const [adminDrawerOpen, setAdminDrawerOpen] = useState(false);
  const [dqDrawerOpen, setDqDrawerOpen] = useState(false);
  const [copilotMode, setCopilotMode] = useState<WindowDisplayMode>("pill");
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
        const json = (await res.json()) as DashboardPayload;
        setData((prev) => ({ ...json, aiStatus: prev.aiStatus }));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let changed = false;
    const nextFilters = { ...filters };

    if (
      !permissions.view_all_regions &&
      user.assignedRegion &&
      nextFilters.region !== user.assignedRegion
    ) {
      nextFilters.region = user.assignedRegion;
      changed = true;
    }

    if (user.preferredUnit === "eaches" && nextFilters.unit !== "EACH") {
      nextFilters.unit = "EACH";
      changed = true;
    } else if (
      user.preferredUnit === "cases" &&
      nextFilters.unit !== "CASE" &&
      user.role !== "COMMERCIAL_LEAD"
    ) {
      nextFilters.unit = "CASE";
      changed = true;
    }

    if (changed) {
      setFilters(nextFilters);
      fetchDashboard(nextFilters);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id, permissions.view_all_regions, user.assignedRegion, user.preferredUnit]);

  // Global keyboard shortcut: ⌘K / Ctrl+K toggles floating pill <-> centered Copilot window
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCopilotMode((prev) => (prev === "pill" ? "normal" : "pill"));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const updateFilter = useCallback(
    <K extends keyof GlobalFilters>(key: K, val: GlobalFilters[K]) => {
      if (
        key === "region" &&
        !permissions.view_all_regions &&
        user.assignedRegion &&
        val !== user.assignedRegion
      ) {
        return;
      }
      setFilters((prev) => {
        const next = { ...prev, [key]: val };
        fetchDashboard(next);
        return next;
      });
      setBriefText(null);
    },
    [permissions.view_all_regions, user.assignedRegion, fetchDashboard]
  );

  const askCopilot = useCallback((question?: string) => {
    if (question) setQueuedQuestion(question);
    setCopilotMode((prev) => (prev === "pill" ? "normal" : prev));
  }, []);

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

  const regions = (data.meta?.regions || []) as unknown as RegionMetaRow[];
  const dqRows = (data.dqAudit || []) as unknown as DqAuditRow[];
  const hasAnyAiKey = Boolean(data.aiStatus?.configured || aiConfig?.apiKey);

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafd] text-[#202124]">
      <TopNavbar
        activeTab={activeTab}
        loading={loading}
        filters={filters}
        regions={regions}
        dqCaveatCount={dqRows.length}
        briefLoading={briefLoading}
        aiStatus={data.aiStatus}
        aiConfig={aiConfig}
        onOpenNavDrawer={() => setNavDrawerOpen(true)}
        onUpdateFilter={updateFilter}
        onGenerateBrief={generateExecutiveBrief}
        onOpenDqDrawer={() => setDqDrawerOpen(true)}
        onOpenAdminDrawer={() => setAdminDrawerOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1600px] flex-1 space-y-5 px-4 pt-5 pb-24 lg:px-6">
        <ExecutiveBriefBanner
          periodLabel={data.meta?.periodRange?.label || filters.period}
          regionLabel={filters.region}
          briefText={briefText}
          briefError={briefError}
          onDismiss={() => {
            setBriefText(null);
            setBriefError(null);
          }}
          onOpenSettings={() => setAdminDrawerOpen(true)}
        />

        <ExecutiveKpiStrip kpis={data.kpis} unit={filters.unit} />

        {activeTab === "OVERVIEW" && (
          <OverviewLens
            data={data}
            filters={filters}
            onUpdateRegion={(r) => updateFilter("region", r)}
            onAskCopilot={askCopilot}
          />
        )}

        {activeTab === "SERVICE" && (
          <ServiceCatalogLens
            service={data.service}
            unit={filters.unit}
            onAskCopilot={askCopilot}
          />
        )}

        {activeTab === "COLD_CHAIN" && (
          <ColdChainLens
            coldChain={data.coldChain}
            warehousesScorecard={data.worstPerformers.warehouses}
            onAskCopilot={askCopilot}
          />
        )}

        {activeTab === "MONEY" && (
          <MoneyCarriersLens
            money={data.money}
            onOpenSettings={() => setAdminDrawerOpen(true)}
            onAskCopilot={askCopilot}
          />
        )}

        {activeTab === "PRICE" && (
          <ShelfPriceLens
            pricing={data.pricing}
            monitoredCities={data.meta?.monitoredPriceCities || []}
            onOpenSettings={() => setAdminDrawerOpen(true)}
            onAskCopilot={askCopilot}
          />
        )}
      </main>

      {/* Floating Bottom-Center Glassmorphic Pill <-> Centered iOS/macOS Copilot Window */}
      <CopilotFloatingDock
        mode={copilotMode}
        onModeChange={setCopilotMode}
        filters={filters}
        aiStatus={data.aiStatus}
        aiConfig={aiConfig}
        hasAnyAiKey={hasAnyAiKey}
        onOpenAiSettings={() => setAdminDrawerOpen(true)}
        initialQuestion={queuedQuestion}
        onConsumedInitialQuestion={() => setQueuedQuestion(null)}
      />

      <NavigationDrawer
        open={navDrawerOpen}
        onClose={() => setNavDrawerOpen(false)}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenBrief={generateExecutiveBrief}
        onOpenDqAudit={() => setDqDrawerOpen(true)}
        dqCaveatCount={dqRows.length}
      />

      <DqGovernanceDrawer
        open={dqDrawerOpen}
        onClose={() => setDqDrawerOpen(false)}
        rows={dqRows}
      />

      <AdminIamDrawer
        open={adminDrawerOpen}
        onClose={() => setAdminDrawerOpen(false)}
        aiStatus={data.aiStatus}
        aiConfig={aiConfig}
        onAiConfigChange={setAiConfig}
      />
    </div>
  );
}
