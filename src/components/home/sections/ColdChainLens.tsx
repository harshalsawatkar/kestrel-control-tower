"use client";

import React, { useMemo } from "react";
import type { DashboardData } from "@/lib/analytics";
import { formatCount, formatInrCompact } from "@/lib/formatters";
import {
  SectionCard,
  PaginatedDataTable,
  TrendChartCard,
  type DataColumn,
} from "@/components/ui";

export interface ColdChainLensProps {
  coldChain: DashboardData["coldChain"];
  warehousesScorecard: DashboardData["worstPerformers"]["warehouses"];
  onAskCopilot: (question: string) => void;
}

export const ColdChainLens = React.memo(function ColdChainLens({
  coldChain,
  warehousesScorecard,
  onAskCopilot,
}: ColdChainLensProps) {
  const inventoryRows: Record<string, unknown>[] = useMemo(() => {
    const excByDc = new Map<string, number>();
    for (const w of (warehousesScorecard || []) as Record<string, unknown>[]) {
      excByDc.set(String(w.warehouse_code), Number(w.excursions_per_100_chilled || 0));
    }
    return ((coldChain?.inventoryByWarehouse || []) as Record<string, unknown>[]).map((inv) => ({
      ...inv,
      excursions_per_100: excByDc.get(String(inv.warehouse_code)) ?? 0,
    }));
  }, [warehousesScorecard, coldChain?.inventoryByWarehouse]);

  const inventoryColumns: DataColumn<Record<string, unknown>>[] = [
    {
      key: "dc",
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
      key: "exc_rate",
      header: "Exc / 100",
      align: "right",
      cellClassName: "font-mono font-bold text-[#e37400]",
      render: (w) => Number(w.excursions_per_100).toFixed(2),
    },
    {
      key: "fresh",
      header: "0–60d Cases",
      align: "right",
      cellClassName: "font-mono text-[#3c4043]",
      render: (w) => formatCount(Number(w.cases_0_30 || 0) + Number(w.cases_31_60 || 0)),
    },
    {
      key: "ageing_90",
      header: "90+d Cases",
      align: "right",
      cellClassName: "font-mono font-semibold text-[#d93025]",
      render: (w) => formatCount(Number(w.cases_90_plus)),
    },
    {
      key: "val_90",
      header: "90+d Risk ₹",
      align: "right",
      cellClassName: "font-mono font-bold text-[#d93025]",
      render: (w) => formatInrCompact(Number(w.value_90_plus_inr)),
    },
    {
      key: "unsellable",
      header: "Damaged/Blocked",
      align: "right",
      cellClassName: "font-mono text-[#5f6368]",
      render: (w) => formatCount(Number(w.unsellable_cases)),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <TrendChartCard
          title="Monthly Chilled Excursions per 100 Deliveries"
          subtitle="18-month transit cold-chain breach rate across chilled dispatches"
          accent="amber"
          action={{
            label: "Query Monthly Excursions →",
            onClick: () =>
              onAskCopilot("Temperature excursions per hundred chilled deliveries, by month."),
          }}
          data={(coldChain?.monthlyTrend || []) as Record<string, unknown>[]}
          xKey="month"
          series={[
            { dataKey: "excursions_per_100", name: "Excursions / 100 Chilled", color: "#e37400" },
          ]}
        />

        <SectionCard
          title="DC Cold Chain & Ageing Batch Risk Matrix"
          subtitle="Transit excursions alongside latest weekly snapshot of 90+ day & unsellable stock"
          accent="red"
        >
          <PaginatedDataTable
            columns={inventoryColumns}
            items={inventoryRows}
            keyExtractor={(w, idx) => String(w.warehouse_code || idx)}
          />
        </SectionCard>
      </div>
    </div>
  );
});
