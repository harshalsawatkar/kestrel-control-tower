"use client";

import React from "react";
import type { DashboardData } from "@/lib/analytics";
import type { GlobalFilters } from "@/lib/types";
import { formatInrCompact, formatInrExact, formatPct } from "@/lib/formatters";
import {
  SectionCard,
  PaginatedDataTable,
  TrendChartCard,
  AlertBanner,
  type DataColumn,
} from "@/components/ui";

export interface OverviewLensProps {
  data: DashboardData;
  filters: GlobalFilters;
  onUpdateRegion: (region: string) => void;
  onAskCopilot: (question: string) => void;
}

export const OverviewLens = React.memo(function OverviewLens({
  data,
  filters,
  onUpdateRegion,
  onAskCopilot,
}: OverviewLensProps) {
  const wp = data.worstPerformers;
  const outletItems = (wp.outlets || []) as Record<string, unknown>[];
  const routeItems = (wp.routes || []) as Record<string, unknown>[];
  const warehouseItems = (wp.warehouses || []) as Record<string, unknown>[];
  const categoryItems = (wp.categories || []) as Record<string, unknown>[];
  const regionItems = (data.service?.byRegion || []) as Record<string, unknown>[];

  const outletColumns: DataColumn<Record<string, unknown>>[] = [
    {
      key: "outlet",
      header: "Outlet",
      render: (o) => (
        <>
          <span className="font-mono text-[11px] text-[#1a73e8] font-medium">
            {String(o.outlet_code)}
          </span>{" "}
          <span className="font-semibold text-[#202124]">{String(o.outlet_name)}</span>
        </>
      ),
    },
    {
      key: "city_channel",
      header: "City · Ch",
      cellClassName: "text-[#5f6368]",
      render: (o) => `${String(o.city)} · ${String(o.channel)}`,
    },
    {
      key: "orders",
      header: "Orders",
      align: "right",
      cellClassName: "font-mono text-[#3c4043]",
      render: (o) => String(o.orders_count),
    },
    {
      key: "fill",
      header: "Fill %",
      align: "right",
      cellClassName: "font-mono font-bold text-[#d93025]",
      render: (o) => formatPct(Number(o.fill_rate_pct)),
    },
    {
      key: "short_val",
      header: "Short Value",
      align: "right",
      cellClassName: "font-mono text-[#3c4043]",
      render: (o) => formatInrCompact(Number(o.short_value_inr)),
    },
  ];

  const routeColumns: DataColumn<Record<string, unknown>>[] = [
    {
      key: "route",
      header: "Route",
      render: (rt) => (
        <>
          <span className="font-mono text-[11px] text-[#e37400] font-medium">
            {String(rt.route_code)}
          </span>{" "}
          <span className="text-[#202124] font-medium">{String(rt.route_name)}</span>
        </>
      ),
    },
    {
      key: "dc_region",
      header: "DC · Region",
      cellClassName: "text-[#5f6368]",
      render: (rt) => `${String(rt.warehouse_code)} · ${String(rt.region_name)}`,
    },
    {
      key: "dispatches",
      header: "Dispatches",
      align: "right",
      cellClassName: "font-mono text-[#3c4043]",
      render: (rt) => String(rt.deliveries_count),
    },
    {
      key: "late_pct",
      header: ">2h Late %",
      align: "right",
      cellClassName: "font-mono font-bold text-[#e37400]",
      render: (rt) => formatPct(Number(rt.late_gt_2h_pct), 1),
    },
    {
      key: "otif",
      header: "OTIF %",
      align: "right",
      cellClassName: "font-mono text-[#3c4043]",
      render: (rt) => formatPct(Number(rt.otif_pct), 1),
    },
  ];

  const warehouseColumns: DataColumn<Record<string, unknown>>[] = [
    {
      key: "warehouse",
      header: "Warehouse",
      render: (w) => (
        <>
          <span className="font-mono text-[11px] text-[#1a73e8] font-medium">
            {String(w.warehouse_code)}
          </span>{" "}
          <span className="font-semibold text-[#202124]">{String(w.warehouse_name)}</span>
        </>
      ),
    },
    {
      key: "case_fill",
      header: "Case Fill",
      align: "right",
      cellClassName: "font-mono text-[#202124]",
      render: (w) => formatPct(Number(w.case_fill_rate_pct)),
    },
    {
      key: "each_fill",
      header: "Each Fill",
      align: "right",
      cellClassName: "font-mono text-[#5f6368]",
      render: (w) => formatPct(Number(w.each_fill_rate_pct)),
    },
    {
      key: "otif",
      header: "OTIF %",
      align: "right",
      cellClassName: "font-mono font-semibold text-[#1a73e8]",
      render: (w) => formatPct(Number(w.otif_pct)),
    },
    {
      key: "exc",
      header: "Exc/100",
      align: "right",
      cellClassName: "font-mono text-[#e37400]",
      render: (w) => Number(w.excursions_per_100_chilled || 0).toFixed(2),
    },
    {
      key: "freight",
      header: "Freight/Case",
      align: "right",
      cellClassName: "font-mono font-semibold text-[#1e8e3e]",
      render: (w) => formatInrExact(Number(w.freight_per_case_inr || 0)),
    },
  ];

  const categoryColumns: DataColumn<Record<string, unknown>>[] = [
    {
      key: "category",
      header: "Category",
      cellClassName: "font-semibold text-[#202124]",
      render: (c) => String(c.category),
    },
    {
      key: "dispatch",
      header: "Dispatch Value",
      align: "right",
      cellClassName: "font-mono text-[#3c4043]",
      render: (c) => formatInrCompact(Number(c.dispatch_value_inr)),
    },
    {
      key: "returns",
      header: "Returns Value",
      align: "right",
      cellClassName: "font-mono font-semibold text-[#d93025]",
      render: (c) => formatInrCompact(Number(c.returns_value_inr)),
    },
    {
      key: "leakage",
      header: "Leakage %",
      align: "right",
      cellClassName: "font-mono font-bold text-[#d93025]",
      render: (c) => formatPct(Number(c.returns_pct_of_dispatch)),
    },
    {
      key: "reason",
      header: "Top Reason",
      headerClassName: "pl-3",
      cellClassName: "pl-3 text-[#3c4043]",
      render: (c) => String(c.leading_reason),
    },
  ];

  const regionColumns: DataColumn<Record<string, unknown>>[] = [
    {
      key: "region",
      header: "Region · RM",
      render: (rg) => (
        <div>
          <div className="font-semibold text-[#202124]">{String(rg.region_name)}</div>
          <div className="text-[10px] text-[#5f6368]">{String(rg.regional_manager)}</div>
        </div>
      ),
    },
    {
      key: "case_fill",
      header: "Case Fill",
      align: "right",
      cellClassName: "font-mono text-[#202124]",
      render: (rg) => formatPct(Number(rg.case_fill_rate_pct)),
    },
    {
      key: "each_fill",
      header: "Each Fill",
      align: "right",
      cellClassName: "font-mono text-[#5f6368]",
      render: (rg) => formatPct(Number(rg.each_fill_rate_pct)),
    },
    {
      key: "otif",
      header: "OTIF %",
      align: "right",
      cellClassName: "font-mono font-bold text-[#1a73e8]",
      render: (rg) => formatPct(Number(rg.otif_pct)),
    },
    {
      key: "late",
      header: ">2h Late",
      align: "right",
      cellClassName: "font-mono text-[#e37400]",
      render: (rg) => formatPct(Number(rg.late_gt_2h_pct), 1),
    },
  ];

  return (
    <div className="space-y-5">
      {/* 2x2 Immediate Worst Performers Grid */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <SectionCard
          title={`Worst Performing Outlets · ${filters.unit} Fill Rate`}
          subtitle="Clean active outlets only (excludes test TST*, closed & soft-deleted)"
          accent="red"
          action={{
            label: "Investigate in Copilot →",
            onClick: () =>
              onAskCopilot(
                "Which five outlets had the lowest case fill rate last month, excluding closed and test outlets?"
              ),
          }}
        >
          <PaginatedDataTable
            columns={outletColumns}
            items={outletItems}
            keyExtractor={(o, idx) => String(o.outlet_code || idx)}
          />
        </SectionCard>

        <SectionCard
          title="Worst Delivery Routes · Severe Delays (>2h Late)"
          subtitle="Ranked by share of dispatches exceeding 120 minutes delay"
          accent="amber"
          action={{
            label: "Diagnose Routes →",
            onClick: () =>
              onAskCopilot(
                "Which routes are more than two hours late on more than one delivery in ten?"
              ),
          }}
          banner={
            wp.routesBreachSummary ? (
              <AlertBanner tone="warning" title="Systemic SLA Breach:">
                {wp.routesBreachSummary.breaching_routes} of {wp.routesBreachSummary.total_routes}{" "}
                active routes breach the &gt;10% two-hour-late threshold (range{" "}
                {wp.routesBreachSummary.min_late_pct}%–{wp.routesBreachSummary.max_late_pct}%).
              </AlertBanner>
            ) : undefined
          }
        >
          <PaginatedDataTable
            columns={routeColumns}
            items={routeItems}
            keyExtractor={(rt, idx) => String(rt.route_code || idx)}
          />
        </SectionCard>

        <SectionCard
          title="Distribution Centre Scorecard (Service · Cold Chain · Freight ₹/Case)"
          subtitle="Reconciles Case Fill, Each Fill, Operational OTIF, Excursions & Freight"
          accent="blue"
          action={{
            label: "Freight by DC →",
            onClick: () =>
              onAskCopilot("Freight cost per delivered case, by warehouse, for the last quarter."),
          }}
        >
          <PaginatedDataTable
            columns={warehouseColumns}
            items={warehouseItems}
            keyExtractor={(w, idx) => String(w.warehouse_code || idx)}
          />
        </SectionCard>

        <SectionCard
          title="Category Margin Leakage · Credit Notes vs Dispatch"
          subtitle="Approved credit notes as % of clean line-level dispatch value"
          accent="green"
          action={{
            label: "Drill into Returns →",
            onClick: () =>
              onAskCopilot(
                "Which categories drive the largest value of returns, and what is the leading reason code?"
              ),
          }}
        >
          <PaginatedDataTable
            columns={categoryColumns}
            items={categoryItems}
            keyExtractor={(c, idx) => String(c.category || idx)}
          />
        </SectionCard>
      </div>

      {/* Regional Manager Comparison + 18-Month Service Trajectory */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <SectionCard
          title={`Regional Performance Matrix (${data.meta?.periodRange?.label || ""})`}
          subtitle="Click any region to filter the entire Control Tower for that Regional Manager"
          className="xl:col-span-5"
        >
          <PaginatedDataTable
            columns={regionColumns}
            items={regionItems}
            keyExtractor={(rg, idx) => String(rg.region_name || idx)}
            isRowSelected={(rg) => filters.region === rg.region_name}
            onRowClick={(rg) => {
              const name = String(rg.region_name);
              onUpdateRegion(filters.region === name ? "ALL" : name);
            }}
          />
        </SectionCard>

        <TrendChartCard
          title="18-Month Service Trajectory (Case Fill % · Each Fill % · Operational OTIF %)"
          subtitle={`Jan 2025 – Jun 2026 (${
            filters.region === "ALL" ? "All India" : filters.region
          })`}
          className="xl:col-span-7"
          data={(data.service?.monthlyTrend || []) as Record<string, unknown>[]}
          xKey="month"
          yDomain={[40, 100]}
          series={[
            { dataKey: "case_fill_rate_pct", name: "Case Fill %", color: "#1a73e8" },
            { dataKey: "each_fill_rate_pct", name: "Each Fill %", color: "#9334ea" },
            { dataKey: "otif_pct", name: "Operational OTIF %", color: "#1e8e3e" },
          ]}
        />
      </div>
    </div>
  );
});
