"use client";

import React from "react";
import type { DashboardData } from "@/lib/analytics";
import type { UnitMode } from "@/lib/types";
import { formatInrCompact, formatInrExact, formatPct, formatCount } from "@/lib/formatters";
import {
  KpiMetricCard,
  DeltaPill,
  StatusBadge,
  type KpiMetricCardProps,
} from "@/components/ui";

export interface ExecutiveKpiStripProps {
  kpis: DashboardData["kpis"];
  unit: UnitMode;
}

export const ExecutiveKpiStrip = React.memo(function ExecutiveKpiStrip({
  kpis,
  unit,
}: ExecutiveKpiStripProps) {
  const cards: KpiMetricCardProps[] = [
    {
      id: "fill-rate",
      label: `Fill Rate (${unit}s)`,
      value: formatPct(kpis.fillRatePct),
      headerRight: <DeltaPill delta={kpis.fillRateDeltaPts} />,
      footerLeft: `Cases: ${kpis.caseFillRatePct}%`,
      footerRight: `Eaches: ${kpis.eachFillRatePct}%`,
    },
    {
      id: "otif",
      label: "Operational OTIF",
      value: formatPct(kpis.otifPct),
      headerRight: <DeltaPill delta={kpis.otifDeltaPts} />,
      footerLeft: `On-Time ≤30m: ${kpis.onTimePct}%`,
      footerRight: `Full: ${kpis.inFullPct}%`,
    },
    {
      id: "excursions",
      label: "Chilled Excursions",
      value: kpis.chilledExcursionsPer100.toFixed(2),
      valueSuffix: "/ 100",
      valueTone: "amber",
      headerRight: <DeltaPill delta={kpis.chilledExcursionsDelta} suffix="/100" invertGood />,
      footerLeft: `Non-reefer: ${formatCount(kpis.reeferMismatchCount)}`,
      footerRight: `Risk: ${formatInrCompact(kpis.nearExpiryValueInr)}`,
    },
    {
      id: "freight",
      label: "Freight / Deliv. Case",
      value: formatInrExact(kpis.freightPerCaseInr),
      headerRight: <DeltaPill delta={kpis.freightPerCaseDeltaInr} suffix="₹" invertGood />,
      footerLeft: `Total: ${formatInrCompact(kpis.totalFreightInr)}`,
      footerRight: `Detention: ${formatInrCompact(kpis.totalDetentionInr)}`,
    },
    {
      id: "returns",
      label: "Returns % Dispatch",
      value: formatPct(kpis.returnsPctOfDispatch),
      valueTone: "red",
      headerRight: <DeltaPill delta={kpis.returnsPctDeltaPts} invertGood />,
      footerLeft: `Credits: ${formatInrCompact(kpis.totalReturnsInr)}`,
      footerRight: `Cold: ${formatInrCompact(kpis.coldChainReturnsInr)}`,
    },
    {
      id: "shelf-price",
      label: "Shelf Price vs MRP",
      value: kpis.avgPriceGapVsMrpPct !== null ? `${kpis.avgPriceGapVsMrpPct}%` : "N/A",
      valueTone: "blue",
      headerRight: (
        <StatusBadge label={`${kpis.monitoredSkusCount} SKUs`} tone="info" mono />
      ),
      footerLeft:
        kpis.avgPriceGapVsMrpPct !== null
          ? `Below MRP (${kpis.undercutListingsCount}/${kpis.totalPriceListings})`
          : "No BazaarPulse city in region",
    },
  ];

  return (
    <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => (
        <KpiMetricCard key={card.id} {...card} />
      ))}
    </section>
  );
});
