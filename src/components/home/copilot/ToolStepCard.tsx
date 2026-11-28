"use client";

import React, { useState } from "react";
import { getToolOrDynamicToolName } from "ai";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faDatabase,
  faChevronDown,
  faChevronRight,
  faTerminal,
  faSpinner,
  faTriangleExclamation,
} from "@fortawesome/free-solid-svg-icons";

export function ToolStepCard({ part }: { part: Record<string, unknown> }) {
  const [expanded, setExpanded] = useState(false);
  const toolName = getToolOrDynamicToolName(part as never);
  const state = String(part.state || "");
  const input = (part.input || {}) as Record<string, unknown>;
  const output = (part.output || {}) as Record<string, unknown>;
  const isRunning = state === "input-streaming" || state === "input-available";
  const isError = state === "output-error" || output?.ok === false;

  const labelMap: Record<string, string> = {
    lookup_entity: "Entity Fuzzy Lookup",
    run_readonly_sql: "Read-Only DuckDB SQL",
    decompose_metric_change: "Root-Cause Variance Decomposition",
    get_data_quality_caveats: "Data Quality Caveat Check",
  };

  const subtitle =
    toolName === "run_readonly_sql"
      ? String(input.purpose || "Executing analytical SQL...")
      : toolName === "decompose_metric_change"
      ? `${input.metric || ""} (${input.period_a_start || ""} → ${input.period_b_start || ""})`
      : toolName === "lookup_entity"
      ? `Searching "${input.query || ""}"`
      : "Checking semantic audit rules";

  return (
    <div className="my-1.5 rounded-xl border border-[#dadce0] bg-white text-xs shadow-2xs overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-[#f8fafd] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          {isRunning ? (
            <FontAwesomeIcon
              icon={faSpinner}
              className="w-3.5 h-3.5 text-[#1a73e8] animate-spin shrink-0"
            />
          ) : isError ? (
            <FontAwesomeIcon
              icon={faTriangleExclamation}
              className="w-3.5 h-3.5 text-[#d93025] shrink-0"
            />
          ) : (
            <FontAwesomeIcon
              icon={faDatabase}
              className="w-3.5 h-3.5 text-[#1e8e3e] shrink-0"
            />
          )}
          <span className="font-semibold text-[#202124]">{labelMap[toolName] || toolName}</span>
          <span className="truncate text-[#5f6368] text-[11px]">— {subtitle}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {typeof output?.durationMs === "number" && (
            <span className="font-mono text-[10px] text-[#5f6368]">
              {output.rowCount !== undefined ? `${output.rowCount} rows · ` : ""}
              {String(output.durationMs)}ms
            </span>
          )}
          <FontAwesomeIcon
            icon={expanded ? faChevronDown : faChevronRight}
            className="w-3 h-3 text-[#5f6368]"
          />
        </div>
      </button>

      {expanded && (
        <div className="space-y-2 border-t border-[#f1f3f4] bg-[#f8fafd] p-3 font-mono text-[11px]">
          {typeof input.sql === "string" ? (
            <div>
              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#1a73e8]">
                <FontAwesomeIcon icon={faTerminal} className="w-3 h-3" />
                <span>Executed AST SQL</span>
              </div>
              <pre className="overflow-x-auto rounded-lg bg-white border border-[#dadce0] p-2 text-[#1e8e3e]">
                {input.sql}
              </pre>
            </div>
          ) : (
            <div>
              <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#5f6368]">
                Input Payload
              </div>
              <pre className="overflow-x-auto rounded-lg bg-white border border-[#dadce0] p-2 text-[#3c4043]">
                {JSON.stringify(input, null, 2)}
              </pre>
            </div>
          )}
          {output && Object.keys(output).length > 0 && (
            <div>
              <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#5f6368]">
                Tool Result Preview
              </div>
              <pre className="max-h-48 overflow-auto rounded-lg bg-white border border-[#dadce0] p-2 text-[#3c4043]">
                {JSON.stringify(output, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
