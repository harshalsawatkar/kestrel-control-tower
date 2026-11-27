"use client";

import React, { useState, useRef, useEffect } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isToolOrDynamicToolUIPart, getToolOrDynamicToolName } from "ai";
import {
  X,
  Sparkles,
  Send,
  Database,
  ChevronDown,
  ChevronRight,
  Loader2,
  KeyRound,
  Trash2,
  Terminal,
  AlertTriangle,
} from "lucide-react";
import { MarkdownLite } from "./MarkdownLite";
import { PERIOD_RANGES, type GlobalFilters } from "@/lib/types";
import type { RuntimeAiConfig } from "@/lib/ai/model";

const STARTER_PROMPTS = [
  "Why did fill rate drop in the West last week?",
  "Which five outlets had the lowest case fill rate last month, excluding closed and test outlets?",
  "What was OTIF by region for the last complete quarter?",
  "Which categories drive the largest value of returns, and what is the leading reason code?",
  "Temperature excursions per hundred chilled deliveries, by month.",
  "Which routes are more than two hours late on more than one delivery in ten?",
  "For our top twenty SKUs by value, how does our MRP compare with the lowest observed competitor price in Mumbai?",
  "Freight cost per delivered case, by warehouse, for the last quarter.",
  "Which outlets ordered a discontinued SKU after its discontinuation date?",
];

function ToolStepCard({ part }: { part: Record<string, unknown> }) {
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
    <div className="my-1.5 rounded-lg border border-slate-700/80 bg-slate-900/90 text-xs">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-800/60"
      >
        <div className="flex items-center gap-2 min-w-0">
          {isRunning ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-sky-400" />
          ) : isError ? (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          ) : (
            <Database className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          )}
          <span className="font-semibold text-slate-200">{labelMap[toolName] || toolName}</span>
          <span className="truncate text-slate-400">— {subtitle}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {typeof output?.durationMs === "number" && (
            <span className="font-mono text-[10px] text-slate-400">
              {output.rowCount !== undefined ? `${output.rowCount} rows · ` : ""}
              {String(output.durationMs)}ms
            </span>
          )}
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          )}
        </div>
      </button>

      {expanded && (
        <div className="space-y-2 border-t border-slate-800 p-3 font-mono text-[11px]">
          {typeof input.sql === "string" && (
            <div>
              <div className="mb-1 flex items-center gap-1 text-[10px] uppercase tracking-wider text-sky-400">
                <Terminal className="h-3 w-3" /> Executed SQL
              </div>
              <pre className="overflow-x-auto rounded bg-slate-950 p-2 text-emerald-300">
                {input.sql}
              </pre>
            </div>
          )}
          {typeof input.sql !== "string" && (
            <div>
              <div className="mb-1 text-[10px] uppercase tracking-wider text-slate-400">Input</div>
              <pre className="overflow-x-auto rounded bg-slate-950 p-2 text-slate-300">
                {JSON.stringify(input, null, 2)}
              </pre>
            </div>
          )}
          {output && Object.keys(output).length > 0 && (
            <div>
              <div className="mb-1 text-[10px] uppercase tracking-wider text-slate-400">
                Tool Result Preview
              </div>
              <pre className="max-h-48 overflow-auto rounded bg-slate-950 p-2 text-slate-300">
                {JSON.stringify(output, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function AskAnythingDrawer({
  open,
  onClose,
  filters,
  aiConfig,
  hasAnyAiKey,
  onOpenAiSettings,
  initialQuestion,
  onConsumedInitialQuestion,
}: {
  open: boolean;
  onClose: () => void;
  filters: GlobalFilters;
  aiConfig: RuntimeAiConfig | undefined;
  hasAnyAiKey: boolean;
  onOpenAiSettings: () => void;
  initialQuestion?: string | null;
  onConsumedInitialQuestion?: () => void;
}) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const { messages, sendMessage, status, error, setMessages, clearError } = useChat({
    transport: new DefaultChatTransport({ api: "/api/chat" }),
  });

  const isBusy = status === "submitted" || status === "streaming";

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, status]);

  useEffect(() => {
    if (open && initialQuestion && !isBusy) {
      const q = initialQuestion;
      onConsumedInitialQuestion?.();
      sendMessage(
        { text: q },
        { body: { filters, aiConfig } }
      );
    }
  }, [open, initialQuestion, isBusy, filters, aiConfig, sendMessage, onConsumedInitialQuestion]);

  if (!open) return null;

  const periodLabel = PERIOD_RANGES[filters.period]?.label || filters.period;

  const submitQuestion = (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed || isBusy) return;
    clearError();
    setInput("");
    sendMessage(
      { text: trimmed },
      { body: { filters, aiConfig } }
    );
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/55 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-slate-800 bg-[#0c1322] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 border border-sky-500/30">
              <Sparkles className="h-4 w-4 text-sky-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Ask-Anything Supply Chain Copilot</h2>
              <p className="text-[11px] text-slate-400">
                Vercel AI SDK · 4-Tool DuckDB Semantic Agent · Snapshot anchored to{" "}
                <code className="text-sky-300">2026-06-30</code>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  clearError();
                }}
                title="Clear conversation"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAiSettings}
              title="Configure AI Provider Key"
              className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800 flex items-center gap-1"
            >
              <KeyRound className="h-3.5 w-3.5 text-sky-400" />
              Key
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Context strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-900/60 px-5 py-2 text-[11px] text-slate-300">
          <div>
            Inherited soft defaults:{" "}
            <span className="font-semibold text-white">{periodLabel}</span> · Region:{" "}
            <span className="font-semibold text-sky-300">{filters.region}</span> · Unit:{" "}
            <span className="font-semibold text-emerald-300">{filters.unit}S</span>
          </div>
          <span className="text-slate-500">Explicit terms in your question override defaults</span>
        </div>

        {!hasAnyAiKey && (
          <div className="mx-5 mt-3 flex items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
            <span>
              No LLM API key detected yet. Configure an OpenAI, Gemini, or Anthropic key to run live
              queries.
            </span>
            <button
              type="button"
              onClick={onOpenAiSettings}
              className="shrink-0 rounded-lg bg-amber-400 px-3 py-1 font-semibold text-slate-950 hover:bg-amber-300"
            >
              Add API Key
            </button>
          </div>
        )}

        {/* Messages / Starter Prompts */}
        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Ask in plain English — backed by verified SQL & variance tools
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Every question runs read-only against Kestrel&apos;s cleaned semantic views (
                  <code>v_order_lines_enriched</code>, <code>v_deliveries_enriched</code>,{" "}
                  <code>v_returns_enriched</code>, <code>v_freight_invoices</code>,{" "}
                  <code>v_price_position</code>). Expand any tool step to inspect the exact SQL and
                  execution latency.
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Try Divya&apos;s Questions
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {STARTER_PROMPTS.map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => submitQuestion(q)}
                      className="rounded-lg border border-slate-800 bg-slate-900/70 px-3.5 py-2.5 text-left text-xs text-slate-200 transition hover:border-sky-500/50 hover:bg-slate-800/80"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[95%] rounded-xl px-4 py-3 ${
                    m.role === "user"
                      ? "bg-sky-600 text-white text-[13px]"
                      : "w-full border border-slate-800 bg-slate-900/60 text-slate-100"
                  }`}
                >
                  {m.parts.map((part, pIdx) => {
                    if (part.type === "text") {
                      return m.role === "user" ? (
                        <div key={pIdx} className="whitespace-pre-wrap">
                          {part.text}
                        </div>
                      ) : (
                        <MarkdownLite key={pIdx} content={part.text} />
                      );
                    }
                    if (isToolOrDynamicToolUIPart(part)) {
                      return (
                        <ToolStepCard
                          key={pIdx}
                          part={part as unknown as Record<string, unknown>}
                        />
                      );
                    }
                    return null;
                  })}
                </div>
              </div>
            ))
          )}

          {isBusy && messages[messages.length - 1]?.role === "user" && (
            <div className="flex items-center gap-2 text-xs text-sky-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              Running Control Tower tools...
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200">
              <div className="font-semibold text-rose-300">Query Error</div>
              <div className="mt-1">{error.message}</div>
            </div>
          )}
        </div>

        {/* Input form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuestion(input);
          }}
          className="border-t border-slate-800 bg-slate-950/80 p-4"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='Ask e.g. "Why did fill rate drop in the West last week?"'
              disabled={isBusy}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isBusy || !input.trim()}
              className="flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-40"
            >
              {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Ask
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
