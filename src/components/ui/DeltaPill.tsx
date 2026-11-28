"use client";

import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowTrendUp, faArrowTrendDown } from "@fortawesome/free-solid-svg-icons";

export interface DeltaPillProps {
  delta: number;
  suffix?: string;
  invertGood?: boolean;
}

export function DeltaPill({ delta, suffix = "pts", invertGood = false }: DeltaPillProps) {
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
