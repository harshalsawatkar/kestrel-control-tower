"use client";

import React from "react";
import { useAuth } from "@/lib/auth/context";
import type { DashboardData } from "@/lib/analytics";
import { formatCount, formatInrCompact, formatInrExact, formatPct } from "@/lib/formatters";
import {
  SectionCard,
  PaginatedDataTable,
  AccessRestrictedCard,
  StatusBadge,
  type DataColumn,
} from "@/components/ui";

export interface ShelfPriceLensProps {
  pricing: DashboardData["pricing"];
  monitoredCities: string[];
  onOpenSettings: () => void;
  onAskCopilot: (question: string) => void;
}

export const ShelfPriceLens = React.memo(function ShelfPriceLens({
  pricing,
  monitoredCities,
  onOpenSettings,
  onAskCopilot,
}: ShelfPriceLensProps) {
  const { permissions } = useAuth();

  if (!permissions.view_competitor_pricing) {
    return (
      <AccessRestrictedCard
        moduleName="BazaarPulse Competitor Shelf Pricing"
        requiredPermission="view_competitor_pricing"
        onOpenSettings={onOpenSettings}
      />
    );
  }

  const top20 = (pricing?.top20Skus || []) as Record<string, unknown>[];
  const byRetailer = (pricing?.byRetailer || []) as Record<string, unknown>[];
  const byCityCat = (pricing?.byCityCategory || []) as Record<string, unknown>[];
  const cityLabel =
    monitoredCities.length > 0 ? monitoredCities.join(", ") : "No Monitored City in Region";

  const top20Columns: DataColumn<Record<string, unknown>>[] = [
    {
      key: "sku",
      header: "SKU · Product",
      render: (p) => (
        <>
          <span className="font-mono text-[11px] text-[#1a73e8] font-medium">
            {String(p.sku_code)}
          </span>{" "}
          <span className="font-semibold text-[#202124]">{String(p.product_name)}</span>
        </>
      ),
    },
    {
      key: "category",
      header: "Category",
      cellClassName: "text-[#5f6368]",
      render: (p) => String(p.category),
    },
    {
      key: "dispatch",
      header: "Dispatch Value",
      align: "right",
      cellClassName: "font-mono text-[#3c4043]",
      render: (p) => formatInrCompact(Number(p.period_dispatch_value_inr)),
    },
    {
      key: "mrp",
      header: "Kestrel MRP",
      align: "right",
      cellClassName: "font-mono font-medium text-[#202124]",
      render: (p) => formatInrExact(Number(p.kestrel_mrp_inr)),
    },
    {
      key: "lowest_comp",
      header: "Lowest Shelf ₹",
      align: "right",
      cellClassName: "font-mono font-semibold text-[#1a73e8]",
      render: (p) =>
        p.min_comp_price_inr !== null && p.min_comp_price_inr !== undefined
          ? formatInrExact(Number(p.min_comp_price_inr))
          : "—",
    },
    {
      key: "gap",
      header: "Gap vs MRP",
      align: "right",
      cellClassName: "font-mono font-bold text-[#e37400]",
      render: (p) =>
        p.min_gap_vs_mrp_pct !== null && p.min_gap_vs_mrp_pct !== undefined
          ? formatPct(Number(p.min_gap_vs_mrp_pct))
          : "N/A",
    },
    {
      key: "retailer",
      header: "Cheapest Shelf",
      headerClassName: "pl-3",
      cellClassName: "pl-3",
      render: (p) =>
        p.min_comp_price_inr !== null && p.min_comp_price_inr !== undefined ? (
          <StatusBadge
            label={`${String(p.cheapest_retailer)} · ${String(p.cheapest_city)}`}
            tone="success"
          />
        ) : (
          <StatusBadge label="Unmonitored" tone="neutral" />
        ),
    },
  ];

  const retailerColumns: DataColumn<Record<string, unknown>>[] = [
    {
      key: "retailer",
      header: "Competitor Retailer",
      cellClassName: "font-semibold text-[#202124]",
      render: (r) => String(r.retailer),
    },
    {
      key: "listings",
      header: "In-Stock / Total",
      align: "right",
      cellClassName: "font-mono text-[#3c4043]",
      render: (r) =>
        `${formatCount(Number(r.in_stock_listings))} / ${formatCount(Number(r.total_listings))}`,
    },
    {
      key: "avg_gap",
      header: "Avg Gap vs MRP",
      align: "right",
      cellClassName: "font-mono font-bold text-[#1a73e8]",
      render: (r) => formatPct(Number(r.avg_gap_pct)),
    },
    {
      key: "deepest",
      header: "Deepest Cut",
      align: "right",
      cellClassName: "font-mono font-semibold text-[#d93025]",
      render: (r) => formatPct(Number(r.deepest_undercut_pct)),
    },
  ];

  const cityCatColumns: DataColumn<Record<string, unknown>>[] = [
    {
      key: "city_cat",
      header: "City · Category",
      render: (c) => (
        <>
          <span className="font-semibold text-[#202124]">{String(c.city)}</span>{" "}
          <span className="text-[#5f6368]">· {String(c.category)}</span>
        </>
      ),
    },
    {
      key: "skus",
      header: "SKUs",
      align: "right",
      cellClassName: "font-mono text-[#3c4043]",
      render: (c) => formatCount(Number(c.skus_count)),
    },
    {
      key: "avg_gap",
      header: "Avg Gap %",
      align: "right",
      cellClassName: "font-mono font-bold text-[#e37400]",
      render: (c) => formatPct(Number(c.avg_gap_pct)),
    },
    {
      key: "undercuts",
      header: "Below MRP",
      align: "right",
      cellClassName: "font-mono text-[#3c4043]",
      render: (c) => `${formatCount(Number(c.undercut_count))}/${formatCount(Number(c.listings_count))}`,
    },
  ];

  return (
    <div className="space-y-5">
      <SectionCard
        title="Top 20 Value SKUs · Kestrel MRP vs Lowest Competitor Shelf Price"
        subtitle={`Automated BazaarPulse crawl (${cityLabel}) — LEFT JOIN preserves unmonitored top SKUs`}
        accent="blue"
        action={{
          label: "Compare Mumbai Top 20 in Copilot →",
          onClick: () =>
            onAskCopilot(
              "For our top twenty SKUs by value, how does our MRP compare with the lowest observed competitor price in Mumbai?"
            ),
        }}
      >
        <PaginatedDataTable
          columns={top20Columns}
          items={top20}
          keyExtractor={(p, idx) => String(p.sku_code || idx)}
        />
      </SectionCard>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <SectionCard
          title="Competitor Retailer Undercut Scorecard"
          subtitle="Shelf discount aggressiveness across all 5 tracked retailers"
        >
          <PaginatedDataTable
            columns={retailerColumns}
            items={byRetailer}
            keyExtractor={(r, idx) => String(r.retailer || idx)}
          />
        </SectionCard>

        <SectionCard
          title="City × Category Shelf Gap Matrix"
          subtitle="Average shelf discount vs Kestrel MRP across Mumbai, Bengaluru, Delhi & Chennai"
        >
          <PaginatedDataTable
            columns={cityCatColumns}
            items={byCityCat}
            keyExtractor={(c, idx) => `${String(c.city)}-${String(c.category)}-${idx}`}
          />
        </SectionCard>
      </div>
    </div>
  );
});
