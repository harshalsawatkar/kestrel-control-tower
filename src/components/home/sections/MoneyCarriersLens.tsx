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

export interface MoneyCarriersLensProps {
  money: DashboardData["money"];
  onOpenSettings: () => void;
  onAskCopilot: (question: string) => void;
}

export const MoneyCarriersLens = React.memo(function MoneyCarriersLens({
  money,
  onOpenSettings,
  onAskCopilot,
}: MoneyCarriersLensProps) {
  const { permissions } = useAuth();

  if (!permissions.view_financial_leakage) {
    return (
      <AccessRestrictedCard
        moduleName="Carrier Freight & Financial Leakage"
        requiredPermission="view_financial_leakage"
        onOpenSettings={onOpenSettings}
      />
    );
  }

  const carriers = (money?.freightByCarrier || []) as Record<string, unknown>[];
  const returnReasons = (money?.returnsByReason || []) as Record<string, unknown>[];

  const carrierColumns: DataColumn<Record<string, unknown>>[] = [
    {
      key: "carrier",
      header: "Carrier",
      render: (c) => (
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[#202124]">{String(c.carrier_name)}</span>
          <StatusBadge
            label={c.carrier_reefer_capable ? "Reefer" : "Ambient"}
            tone={c.carrier_reefer_capable ? "info" : "neutral"}
          />
        </div>
      ),
    },
    {
      key: "invoices",
      header: "Invoices",
      align: "right",
      cellClassName: "font-mono text-[#3c4043]",
      render: (c) => formatCount(Number(c.invoices_count)),
    },
    {
      key: "billed",
      header: "Active Billed",
      align: "right",
      cellClassName: "font-mono font-bold text-[#1a73e8]",
      render: (c) => formatInrCompact(Number(c.active_billed_inr)),
    },
    {
      key: "detention",
      header: "Detention Fees",
      align: "right",
      cellClassName: "font-mono font-semibold text-[#d93025]",
      render: (c) => formatInrCompact(Number(c.detention_inr)),
    },
    {
      key: "disputed",
      header: "Disputed (Excl.)",
      align: "right",
      cellClassName: "font-mono text-[#e37400]",
      render: (c) =>
        `${formatInrCompact(Number(c.disputed_inr))} (${formatPct(Number(c.disputed_pct), 1)})`,
    },
    {
      key: "rate_km",
      header: "Avg ₹/km",
      align: "right",
      cellClassName: "font-mono text-[#3c4043]",
      render: (c) => formatInrExact(Number(c.avg_inr_per_km), 1),
    },
  ];

  const returnColumns: DataColumn<Record<string, unknown>>[] = [
    {
      key: "reason",
      header: "Credit Note Reason",
      render: (r) => (
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-[#5f6368]">
            {String(r.return_reason_code)}
          </span>
          <span className="font-semibold text-[#202124]">{String(r.reason_label)}</span>
          {Boolean(r.is_cold_chain_related) && <StatusBadge label="Cold Chain" tone="warning" />}
        </div>
      ),
    },
    {
      key: "notes",
      header: "Credit Notes",
      align: "right",
      cellClassName: "font-mono text-[#3c4043]",
      render: (r) => formatCount(Number(r.credit_notes_count)),
    },
    {
      key: "cases",
      header: "Return Cases",
      align: "right",
      cellClassName: "font-mono text-[#3c4043]",
      render: (r) => formatCount(Number(r.return_cases)),
    },
    {
      key: "value",
      header: "Credit Value",
      align: "right",
      cellClassName: "font-mono font-bold text-[#d93025]",
      render: (r) => formatInrCompact(Number(r.credit_value_inr)),
    },
    {
      key: "share",
      header: "Share %",
      align: "right",
      cellClassName: "font-mono font-semibold text-[#202124]",
      render: (r) => formatPct(Number(r.share_pct), 1),
    },
  ];

  return (
    <div className="space-y-5">
      <SectionCard
        title="Carrier Freight Performance, Detention & Disputed Invoices"
        subtitle="Partner Logistics API billing across 5 freight carriers (paise normalized to INR)"
        accent="blue"
        action={{
          label: "Audit Freight / Case →",
          onClick: () =>
            onAskCopilot("Freight cost per delivered case, by warehouse, for the last quarter."),
        }}
      >
        <PaginatedDataTable
          columns={carrierColumns}
          items={carriers}
          keyExtractor={(c, idx) => String(c.carrier_id || idx)}
        />
      </SectionCard>

      <SectionCard
        title="Approved Credit Note Leakage by Return Reason"
        subtitle="Financial breakdown of approved credit notes (negative upstream quantities normalized)"
        accent="red"
        action={{
          label: "Drill into Category Returns →",
          onClick: () =>
            onAskCopilot(
              "Which categories drive the largest value of returns, and what is the leading reason code?"
            ),
        }}
      >
        <PaginatedDataTable
          columns={returnColumns}
          items={returnReasons}
          keyExtractor={(r, idx) => String(r.return_reason_code || idx)}
        />
      </SectionCard>
    </div>
  );
});
