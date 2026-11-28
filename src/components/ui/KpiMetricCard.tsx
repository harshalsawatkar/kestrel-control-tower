"use client";

import React from "react";

export type MetricValueTone = "default" | "blue" | "amber" | "red" | "green";

const VALUE_TONE_CLASSES: Record<MetricValueTone, string> = {
  default: "text-[#202124]",
  blue: "text-[#1a73e8]",
  amber: "text-[#e37400]",
  red: "text-[#d93025]",
  green: "text-[#1e8e3e]",
};

export interface KpiMetricCardProps {
  id: string;
  label: string;
  value: string;
  valueSuffix?: string;
  valueTone?: MetricValueTone;
  headerRight?: React.ReactNode;
  footerLeft: string;
  footerRight?: string;
}

export const KpiMetricCard = React.memo(function KpiMetricCard({
  label,
  value,
  valueSuffix,
  valueTone = "default",
  headerRight,
  footerLeft,
  footerRight,
}: KpiMetricCardProps) {
  return (
    <div className="rounded-2xl border border-[#dadce0] bg-white p-4 shadow-2xs flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-[#5f6368] uppercase tracking-wider">
          <span className="truncate">{label}</span>
          {headerRight && <div className="shrink-0">{headerRight}</div>}
        </div>
        <div className={`mt-1.5 text-2xl font-bold tracking-tight ${VALUE_TONE_CLASSES[valueTone]}`}>
          {value}
          {valueSuffix && (
            <span className="ml-1 text-xs font-normal text-[#5f6368]">{valueSuffix}</span>
          )}
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#5f6368] border-t border-[#f1f3f4] pt-1.5 font-medium">
        <span className="truncate">{footerLeft}</span>
        {footerRight && <span className="shrink-0">{footerRight}</span>}
      </div>
    </div>
  );
});
