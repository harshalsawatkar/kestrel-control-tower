"use client";

import React from "react";
import { X, ShieldAlert } from "lucide-react";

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
    if (sev === "CRITICAL") return "bg-rose-500/20 text-rose-300 border-rose-500/40";
    if (sev === "HIGH") return "bg-amber-500/20 text-amber-300 border-amber-500/40";
    if (sev === "MEDIUM") return "bg-sky-500/20 text-sky-300 border-sky-500/40";
    return "bg-slate-700/50 text-slate-300 border-slate-600";
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-slate-800 bg-[#0d1424] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-bold text-white">
                Data Quality & Semantic Governance Ledger ({rows.length} Anomalies)
              </h2>
              <p className="text-xs text-slate-400">
                Upstream defects detected across SQLite, Partner Logistics API & BazaarPulse — and how
                the semantic mart handles them without mutating raw source data.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {rows.map((r) => (
            <div
              key={r.issue_id}
              className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 transition hover:border-slate-700"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-sky-400">{r.issue_id}</span>
                  <span className="text-xs font-medium text-slate-400">· {r.domain}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-slate-300">
                    {Number(r.affected_rows || 0).toLocaleString()} affected rows
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${badgeStyle(
                      r.severity
                    )}`}
                  >
                    {r.severity}
                  </span>
                </div>
              </div>
              <h3 className="mt-1.5 text-xs font-semibold text-white">{r.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">{r.handling_rule}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
