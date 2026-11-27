"use client";

import React, { useState, useRef, useEffect } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isToolOrDynamicToolUIPart, getToolOrDynamicToolName } from "ai";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faXmark,
  faPaperPlane,
  faDatabase,
  faChevronDown,
  faChevronRight,
  faTerminal,
  faTrashCan,
  faSpinner,
  faTriangleExclamation,
  faRobot,
  faUser,
  faBolt,
} from "@fortawesome/free-solid-svg-icons";
import { MarkdownLite } from "./MarkdownLite";
import { PERIOD_RANGES, type GlobalFilters } from "@/lib/types";
import type { RuntimeAiConfig } from "@/lib/ai/model";
import { useAuth } from "@/lib/auth/context";
import { AccessRestrictedNotice } from "./AccessRestrictedNotice";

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
    <div className="my-1.5 rounded-xl border border-[#dadce0] bg-white text-xs shadow-2xs overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-[#f8fafd] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          {isRunning ? (
            <FontAwesomeIcon icon={faSpinner} className="w-3.5 h-3.5 text-[#1a73e8] animate-spin shrink-0" />
          ) : isError ? (
            <FontAwesomeIcon icon={faTriangleExclamation} className="w-3.5 h-3.5 text-[#d93025] shrink-0" />
          ) : (
            <FontAwesomeIcon icon={faDatabase} className="w-3.5 h-3.5 text-[#1e8e3e] shrink-0" />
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
          {typeof input.sql === "string" && (
            <div>
              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#1a73e8]">
                <FontAwesomeIcon icon={faTerminal} className="w-3 h-3" />
                <span>Executed AST SQL</span>
              </div>
              <pre className="overflow-x-auto rounded-lg bg-white border border-[#dadce0] p-2 text-[#1e8e3e]">
                {input.sql}
              </pre>
            </div>
          )}
          {typeof input.sql !== "string" && (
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
  const { permissions } = useAuth();
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const { messages, sendMessage, status, setMessages } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/chat",
      body: {
        filters,
        aiConfig,
      },
    }),
  });

  const isLoading = status === "submitted" || status === "streaming";

  // Consume starter prompt if queued from UI
  useEffect(() => {
    if (open && initialQuestion && status !== "streaming") {
      sendMessage({ text: initialQuestion });
      if (onConsumedInitialQuestion) onConsumedInitialQuestion();
    }
  }, [open, initialQuestion, status, sendMessage, onConsumedInitialQuestion]);

  // Auto-scroll to bottom as new tokens/tools arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, status]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    const text = input.trim();
    setInput("");
    sendMessage({ text });
  };

  const periodLabel = PERIOD_RANGES[filters.period]?.label || filters.period;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-all">
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-[#dadce0] bg-white shadow-2xl animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#dadce0] px-6 py-4 bg-white">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-[#e8f0fe] text-[#1a73e8] flex items-center justify-center">
              <FontAwesomeIcon icon={faRobot} className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-[#202124]">
                  Kestrel Intelligence Copilot
                </h2>
                <span className="rounded-full bg-[#e6f4ea] px-2 py-0.5 text-[10px] font-semibold text-[#1e8e3e]">
                  Gemini 3.5 Active
                </span>
              </div>
              <p className="text-xs text-[#5f6368]">
                Context: {periodLabel} · Region: {filters.region} · Units: {filters.unit}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                className="rounded-lg p-2 text-[#5f6368] hover:bg-[#f1f3f4] hover:text-[#d93025] transition-colors"
                title="Clear conversation"
              >
                <FontAwesomeIcon icon={faTrashCan} className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#5f6368] hover:bg-[#f1f3f4] hover:text-[#202124] transition-colors"
            >
              <FontAwesomeIcon icon={faXmark} className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content area: Check Permission */}
        {!permissions.access_ai_copilot ? (
          <div className="flex-1 p-6 flex items-center justify-center">
            <AccessRestrictedNotice
              moduleName="AI Intelligence Copilot"
              requiredPermission="access_ai_copilot"
              onOpenSettings={onOpenAiSettings}
            />
          </div>
        ) : (
          <>
            {/* Messages Scroll Area */}
            <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-6 bg-[#f8fafd]">
              {messages.length === 0 ? (
                <div className="space-y-4 pt-4">
                  <div className="rounded-2xl border border-[#dadce0] bg-white p-5 shadow-xs">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#202124] mb-1">
                      <FontAwesomeIcon icon={faBolt} className="w-4 h-4 text-[#1a73e8]" />
                      <span>Ask Plain-English Supply Chain Questions</span>
                    </div>
                    <p className="text-xs text-[#5f6368] leading-relaxed">
                      Powered by Vercel AI SDK and Google Gemini 3.5. Queries are resolved via AST-guarded DuckDB SQL, fuzzy entity lookups, and variance drivers.
                    </p>
                  </div>

                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5f6368] mb-2 px-1">
                      Illustrative Executive Questions
                    </div>
                    <div className="space-y-1.5">
                      {STARTER_PROMPTS.map((prompt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => sendMessage({ text: prompt })}
                          className="w-full rounded-xl border border-[#dadce0] bg-white p-3 text-left text-xs text-[#3c4043] hover:border-[#1a73e8] hover:bg-[#e8f0fe] hover:text-[#1a73e8] transition-all cursor-pointer shadow-2xs"
                        >
                          <span className="font-semibold mr-1.5 text-[#1a73e8]">{idx + 1}.</span>
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((m) => {
                  const isUser = m.role === "user";
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col space-y-1.5 ${isUser ? "items-end" : "items-start"}`}
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#5f6368] px-1">
                        <FontAwesomeIcon icon={isUser ? faUser : faRobot} className="w-3 h-3 text-[#1a73e8]" />
                        <span>{isUser ? "You" : "Kestrel Copilot"}</span>
                      </div>

                      <div
                        className={`max-w-[90%] rounded-2xl p-4 text-xs shadow-2xs ${
                          isUser
                            ? "bg-[#1a73e8] text-white rounded-tr-xs"
                            : "bg-white border border-[#dadce0] text-[#202124] rounded-tl-xs"
                        }`}
                      >
                        {m.parts && m.parts.length > 0 ? (
                          m.parts.map((part, pIdx) => {
                            if (isToolOrDynamicToolUIPart(part)) {
                              return <ToolStepCard key={pIdx} part={part as never} />;
                            }
                            if (part.type === "text") {
                              return <MarkdownLite key={pIdx} text={part.text} />;
                            }
                            return null;
                          })
                        ) : (
                          <MarkdownLite text={(m as unknown as { text?: string }).text || ""} />
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {isLoading && (
                <div className="flex items-center gap-2 text-xs text-[#1a73e8] p-2 bg-[#e8f0fe] rounded-xl w-fit">
                  <FontAwesomeIcon icon={faSpinner} className="w-3.5 h-3.5 animate-spin" />
                  <span>Analyzing operational data & calculating drivers...</span>
                </div>
              )}
            </div>

            {/* Input Form */}
            <form onSubmit={handleSubmit} className="border-t border-[#dadce0] bg-white p-4">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Ask a question about fill rate, excursions, carrier leakage, or competitor prices..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={isLoading}
                  className="flex-1 rounded-xl border border-[#dadce0] bg-[#f8fafd] px-4 py-2.5 text-xs text-[#202124] placeholder-[#80868b] focus:border-[#1a73e8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1a73e8]/20 transition-all disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={isLoading || !input.trim()}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1a73e8] text-white hover:bg-[#1557b0] transition-colors disabled:opacity-40 cursor-pointer shadow-xs shrink-0"
                >
                  <FontAwesomeIcon icon={faPaperPlane} className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
