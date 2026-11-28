"use client";

import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faShieldHalved,
  faTriangleExclamation,
  faCircleCheck,
} from "@fortawesome/free-solid-svg-icons";
import { SlideOverDrawer, StatusBadge, type BadgeTone } from "@/components/ui";
import { formatCount } from "@/lib/formatters";
import type { DqAuditRow } from "../types";

export interface DqGovernanceDrawerProps {
  open: boolean;
  onClose: () => void;
  rows: DqAuditRow[];
}

function mapSeverityTone(sev: string): BadgeTone {
  if (sev === "CRITICAL") return "critical";
  if (sev === "HIGH") return "warning";
  if (sev === "MEDIUM") return "info";
  return "neutral";
}

export function DqGovernanceDrawer({ open, onClose, rows }: DqGovernanceDrawerProps) {
  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      icon={faShieldHalved}
      iconTone="amber"
      title={`Data Quality & Semantic Governance (${rows.length} Anomalies)`}
      subtitle="Upstream quirks across SQLite, Partner API & BazaarPulse — handled in semantic views without mutating raw sources"
      bodyClassName="flex-1 space-y-3 overflow-y-auto p-6 bg-[#f8fafd]"
      footer={
        <div className="flex items-center justify-between text-xs text-[#5f6368]">
          <span>Audit Source: DuckDB In-Memory Semantic Governance (`v_dq_audit`)</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-white border border-[#dadce0] text-[#202124] hover:bg-[#f1f3f4] font-medium transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      }
    >
      {rows.map((r) => (
        <div
          key={r.issue_id}
          className="rounded-xl border border-[#dadce0] bg-white p-4 shadow-xs space-y-2 hover:border-[#bdc1c6] transition-colors"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="font-mono text-xs font-bold text-[#202124]">{r.issue_id}</span>
              <span className="rounded bg-[#f1f3f4] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#5f6368]">
                {r.domain}
              </span>
            </div>
            <StatusBadge label={r.severity} tone={mapSeverityTone(r.severity)} />
          </div>

          <div className="text-xs font-semibold text-[#202124]">{r.title}</div>

          <div className="flex items-center gap-4 text-xs">
            <div className="text-[#1e8e3e] flex items-center space-x-1">
              <FontAwesomeIcon icon={faCircleCheck} className="w-3 h-3" />
              <span>
                Clean rows: <strong className="font-mono">{formatCount(r.clean_count)}</strong>
              </span>
            </div>
            <div className="text-[#d93025] flex items-center space-x-1">
              <FontAwesomeIcon icon={faTriangleExclamation} className="w-3 h-3" />
              <span>
                Affected: <strong className="font-mono">{formatCount(r.affected_rows)}</strong>
              </span>
            </div>
          </div>

          <div className="rounded-lg bg-[#f8fafd] border border-[#e8eaed] p-2.5 text-[11px] text-[#3c4043] leading-relaxed">
            <strong className="text-[#202124]">Handling Rule: </strong>
            {r.handling_rule}
          </div>
        </div>
      ))}
    </SlideOverDrawer>
  );
}
