"use client";

import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faShieldHalved,
  faXmark,
  faTriangleExclamation,
  faCircleCheck,
  faDatabase,
} from "@fortawesome/free-solid-svg-icons";

export interface DqAuditRow {
  issue_id: string;
  domain: string;
  severity: string;
  title: string;
  clean_count: number;
  affected_rows: number;
  handling_rule: string;
}

export function DqAuditDrawer({
  open,
  onClose,
  rows,
}: {
  open: boolean;
  onClose: () => void;
  rows: DqAuditRow[];
}) {
  if (!open) return null;

  const badgeStyle = (sev: string) => {
    if (sev === "CRITICAL") return "bg-[#fce8e6] text-[#d93025] border-[#fad2cf]";
    if (sev === "HIGH") return "bg-[#fef7e0] text-[#e37400] border-[#feefc3]";
    if (sev === "MEDIUM") return "bg-[#e8f0fe] text-[#1a73e8] border-[#d2e3fc]";
    return "bg-[#f1f3f4] text-[#5f6368] border-[#dadce0]";
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-all">
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-[#dadce0] bg-white shadow-2xl animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#dadce0] px-6 py-4 bg-white">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-[#fef7e0] flex items-center justify-center text-[#e37400]">
              <FontAwesomeIcon icon={faShieldHalved} className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#202124]">
                Data Quality & Semantic Governance ({rows.length} Anomalies)
              </h2>
              <p className="text-xs text-[#5f6368]">
                Upstream quirks detected across SQLite, Partner API & BazaarPulse — handled in semantic views without mutating raw sources.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#5f6368] hover:bg-[#f1f3f4] hover:text-[#202124] transition-colors"
          >
            <FontAwesomeIcon icon={faXmark} className="w-4 h-4" />
          </button>
        </div>

        {/* Content list */}
        <div className="flex-1 space-y-3 overflow-y-auto p-6 bg-[#f8fafd]">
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
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeStyle(
                    r.severity
                  )}`}
                >
                  {r.severity}
                </span>
              </div>

              <div className="text-xs font-semibold text-[#202124]">{r.title}</div>

              <div className="flex items-center gap-4 text-xs">
                <div className="text-[#1e8e3e] flex items-center space-x-1">
                  <FontAwesomeIcon icon={faCircleCheck} className="w-3 h-3" />
                  <span>Clean rows: <strong className="font-mono">{Number(r.clean_count).toLocaleString()}</strong></span>
                </div>
                <div className="text-[#d93025] flex items-center space-x-1">
                  <FontAwesomeIcon icon={faTriangleExclamation} className="w-3 h-3" />
                  <span>Affected: <strong className="font-mono">{Number(r.affected_rows).toLocaleString()}</strong></span>
                </div>
              </div>

              <div className="rounded-lg bg-[#f8fafd] border border-[#e8eaed] p-2.5 text-[11px] text-[#3c4043] leading-relaxed">
                <strong className="text-[#202124]">Handling Rule: </strong>
                {r.handling_rule}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="border-t border-[#dadce0] bg-white px-6 py-3 flex items-center justify-between text-xs text-[#5f6368]">
          <span>Audit Source: DuckDB In-Memory Semantic Governance</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-white border border-[#dadce0] text-[#202124] hover:bg-[#f1f3f4] font-medium transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
