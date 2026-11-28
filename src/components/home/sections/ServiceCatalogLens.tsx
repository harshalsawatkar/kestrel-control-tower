"use client";

import React, { useMemo } from "react";
import type { DashboardData } from "@/lib/analytics";
import type { UnitMode } from "@/lib/types";
import { formatCount, formatInrCompact } from "@/lib/formatters";
import {
  SectionCard,
  PaginatedDataTable,
  TrendChartCard,
  AlertBanner,
  type DataColumn,
} from "@/components/ui";

export interface ServiceCatalogLensProps {
  service: DashboardData["service"];
  unit: UnitMode;
  onAskCopilot: (question: string) => void;
}

export const ServiceCatalogLens = React.memo(function ServiceCatalogLens({
  service,
  unit,
  onAskCopilot,
}: ServiceCatalogLensProps) {
  const discSummary = service.discontinuedSummary;
  const discOutlets = (service.discontinuedTopOutlets || []) as Record<string, unknown>[];
  const shortReasons = (service.shortReasons || []) as Record<string, unknown>[];
  const delayBuckets = (service.delayBuckets || []) as Record<string, unknown>[];

  const discontinuedColumns: DataColumn<Record<string, unknown>>[] = [
    {
      key: "outlet",
      header: "Outlet",
      render: (d) => (
        <>
          <span className="font-mono text-[11px] text-[#1a73e8] font-medium">
            {String(d.outlet_code)}
          </span>{" "}
          <span className="font-semibold text-[#202124]">{String(d.outlet_name)}</span>
        </>
      ),
    },
    {
      key: "city_region",
      header: "City · Region",
      cellClassName: "text-[#5f6368]",
      render: (d) => `${String(d.city)} · ${String(d.region_name)}`,
    },
    {
      key: "skus",
      header: "Distinct Discontinued SKUs",
      align: "right",
      cellClassName: "font-mono text-[#3c4043]",
      render: (d) => formatCount(Number(d.distinct_disc_skus)),
    },
    {
      key: "lines",
      header: "Post-Cutoff Lines",
      align: "right",
      cellClassName: "font-mono font-bold text-[#d93025]",
      render: (d) => formatCount(Number(d.post_disc_lines)),
    },
    {
      key: "value",
      header: "Ordered Value",
      align: "right",
      cellClassName: "font-mono font-semibold text-[#202124]",
      render: (d) => formatInrCompact(Number(d.ordered_value_inr)),
    },
  ];

  const shortReasonColumns: DataColumn<Record<string, unknown>>[] = useMemo(
    () => [
      {
        key: "reason",
        header: "Short-Supply Reason Code",
        cellClassName: "font-mono text-[11px] font-semibold text-[#202124]",
        render: (s) => String(s.short_reason_code || "UNSPECIFIED"),
      },
      {
        key: "lines",
        header: "Affected Lines",
        align: "right",
        cellClassName: "font-mono text-[#3c4043]",
        render: (s) => formatCount(Number(s.lines_count)),
      },
      {
        key: "units",
        header: `Short ${unit}s`,
        align: "right",
        cellClassName: "font-mono font-semibold text-[#e37400]",
        render: (s) => formatCount(Number(s.lost_units)),
      },
      {
        key: "value",
        header: "Short Value",
        align: "right",
        cellClassName: "font-mono font-bold text-[#d93025]",
        render: (s) => formatInrCompact(Number(s.lost_value_inr)),
      },
    ],
    [unit]
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <SectionCard
          title="Short-Supply Root Cause Breakdown"
          subtitle={`Unfulfilled ${unit.toLowerCase()} volume & value by warehouse short reason code`}
          accent="amber"
          action={{
            label: "Decompose Fill Rate →",
            onClick: () => onAskCopilot("Why did fill rate drop in the West last week?"),
          }}
        >
          <PaginatedDataTable
            columns={shortReasonColumns}
            items={shortReasons}
            keyExtractor={(s, idx) => String(s.short_reason_code || idx)}
          />
        </SectionCard>

        <TrendChartCard
          title="Transit Arrival Delay Distribution"
          subtitle="Share of clean completed dispatches across SLA delay bands"
          accent="blue"
          chartType="bar"
          data={delayBuckets}
          xKey="bucket"
          series={[{ dataKey: "deliveries_count", name: "Dispatches", color: "#1a73e8" }]}
        />
      </div>

      <SectionCard
        title="Discontinued SKU Orders Post-Cutoff (Catalog Validation Bug)"
        subtitle="Active outlets placing orders for SKUs after their official discontinuation date"
        accent="red"
        action={{
          label: "Analyze in Copilot →",
          onClick: () =>
            onAskCopilot("Which outlets ordered a discontinued SKU after its discontinuation date?"),
        }}
        banner={
          discSummary ? (
            <AlertBanner tone="critical" title="Systemic Catalog Leak:">
              {formatCount(discSummary.affected_active_outlets)} of{" "}
              {formatCount(discSummary.total_active_outlets)} active clean outlets ordered{" "}
              {discSummary.post_disc_skus} discontinued SKUs post-cutoff (
              {formatCount(discSummary.post_disc_lines)} lines ·{" "}
              {formatInrCompact(discSummary.post_disc_value_inr)}) due to missing catalog blocks in
              SFA/ERP/API.
            </AlertBanner>
          ) : undefined
        }
      >
        <PaginatedDataTable
          columns={discontinuedColumns}
          items={discOutlets}
          keyExtractor={(d, idx) => String(d.outlet_code || idx)}
        />
      </SectionCard>
    </div>
  );
});
