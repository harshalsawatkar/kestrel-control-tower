"use client";

import React from "react";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

export type BadgeTone = "critical" | "warning" | "success" | "info" | "neutral";

const TONE_CLASSES: Record<BadgeTone, string> = {
  critical: "bg-[#fce8e6] text-[#d93025] border-[#fad2cf]",
  warning: "bg-[#fef7e0] text-[#e37400] border-[#feefc3]",
  success: "bg-[#e6f4ea] text-[#1e8e3e] border-[#ceead6]",
  info: "bg-[#e8f0fe] text-[#1a73e8] border-[#d2e3fc]",
  neutral: "bg-[#f1f3f4] text-[#5f6368] border-[#dadce0]",
};

export interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  icon?: IconDefinition;
  mono?: boolean;
}

export function StatusBadge({ label, tone = "neutral", icon, mono = false }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
        mono ? "font-mono" : ""
      } ${TONE_CLASSES[tone]}`}
    >
      {icon && <FontAwesomeIcon icon={icon} className="w-2.5 h-2.5 shrink-0" />}
      <span>{label}</span>
    </span>
  );
}
