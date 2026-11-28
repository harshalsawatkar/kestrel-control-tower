"use client";

import React, { useState, useRef, useEffect } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isToolOrDynamicToolUIPart, getToolOrDynamicToolName } from "ai";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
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
import {
  SlideOverDrawer,
  StatusBadge,
  AlertBanner,
  AccessRestrictedCard,
  MarkdownLite,
} from "@/components/ui";
import { PERIOD_RANGES, type GlobalFilters } from "@/lib/types";
import type { ProviderStatus, RuntimeAiConfig } from "@/lib/ai/model";
import { useAuth } from "@/lib/auth/context";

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

export interface CopilotDrawerProps {
  open: boolean;
  onClose: () => void;
  filters: GlobalFilters;
  aiStatus?: ProviderStatus;
  aiConfig: RuntimeAiConfig | undefined;
  hasAnyAiKey: boolean;
  onOpenAiSettings: () => void;
  initialQuestion?: string | null;
  onConsumedInitialQuestion?: () => void;
}

export function CopilotDrawer({
  open,
  onClose,
  filters,
  aiStatus,
  aiConfig,
  hasAnyAiKey,
  onOpenAiSettings,
  initialQuestion,
  onConsumedInitialQuestion,
}: CopilotDrawerProps) {
  const { permissions } = useAuth();
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const { messages, sendMessage, status, error, setMessages } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/chat",
      body: { filters, aiConfig },
    }),
  });

  const isLoading = status === "submitted" || status === "streaming";

  useEffect(() => {
    if (open && initialQuestion && status !== "streaming") {
      sendMessage({ text: initialQuestion });
      if (onConsumedInitialQuestion) onConsumedInitialQuestion();
    }
  }, [open, initialQuestion, status, sendMessage, onConsumedInitialQuestion]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, status]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    const text = input.trim();
    setInput("");
    sendMessage({ text });
  };

  const periodLabel = PERIOD_RANGES[filters.period]?.label || filters.period;
  const activeModel = aiConfig?.model || aiStatus?.defaultModel || "Unconfigured";

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      icon={faRobot}
      iconTone="blue"
      title="Kestrel Intelligence Copilot"
      subtitle={`Context: ${periodLabel} · Region: ${filters.region} · Units: ${filters.unit}`}
      badge={
        <StatusBadge
          label={hasAnyAiKey ? activeModel : "Key Required"}
          tone={hasAnyAiKey ? "success" : "warning"}
          mono
        />
      }
      headerActions={
        messages.length > 0 ? (
          <button
            type="button"
            onClick={() => setMessages([])}
            className="rounded-lg p-2 text-[#5f6368] hover:bg-[#f1f3f4] hover:text-[#d93025] transition-colors cursor-pointer"
            title="Clear conversation"
          >
            <FontAwesomeIcon icon={faTrashCan} className="w-3.5 h-3.5" />
          </button>
        ) : undefined
      }
      bodyClassName="flex-1 flex flex-col overflow-hidden bg-[#f8fafd]"
    >
      {!permissions.access_ai_copilot ? (
        <div className="flex-1 p-6 flex items-center justify-center">
          <AccessRestrictedCard
            moduleName="AI Intelligence Copilot"
            requiredPermission="access_ai_copilot"
            onOpenSettings={onOpenAiSettings}
          />
        </div>
      ) : (
        <>
          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-6">
            {!hasAnyAiKey && (
              <AlertBanner
                tone="warning"
                title="No AI API Key Detected:"
                action={
                  <button
                    type="button"
                    onClick={onOpenAiSettings}
                    className="underline font-semibold cursor-pointer"
                  >
                    Configure Key
                  </button>
                }
              >
                Add a Gemini, OpenAI, or Anthropic key in Settings or `.env` to run live Copilot
                queries.
              </AlertBanner>
            )}

            {messages.length === 0 ? (
              <div className="space-y-4 pt-2">
                <div className="rounded-2xl border border-[#dadce0] bg-white p-5 shadow-xs">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#202124] mb-1">
                    <FontAwesomeIcon icon={faBolt} className="w-4 h-4 text-[#1a73e8]" />
                    <span>Ask Plain-English Supply Chain Questions</span>
                  </div>
                  <p className="text-xs text-[#5f6368] leading-relaxed">
                    Powered by Vercel AI SDK 4-tool agent harness: AST-guarded DuckDB SQL, fuzzy
                    entity resolution, variance decomposition, and semantic governance caveats.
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
                    className={`flex flex-col space-y-1.5 ${
                      isUser ? "items-end" : "items-start"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#5f6368] px-1">
                      <FontAwesomeIcon
                        icon={isUser ? faUser : faRobot}
                        className="w-3 h-3 text-[#1a73e8]"
                      />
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

            {error && (
              <AlertBanner
                tone="critical"
                title="AI Stream Error:"
                action={
                  <button
                    type="button"
                    onClick={onOpenAiSettings}
                    className="underline font-semibold cursor-pointer"
                  >
                    Update Key/Model
                  </button>
                }
              >
                {error.message}
              </AlertBanner>
            )}

            {isLoading && (
              <div className="flex items-center gap-2 text-xs text-[#1a73e8] p-2 bg-[#e8f0fe] rounded-xl w-fit">
                <FontAwesomeIcon icon={faSpinner} className="w-3.5 h-3.5 animate-spin" />
                <span>Analyzing operational data & calculating drivers...</span>
              </div>
            )}
          </div>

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
    </SlideOverDrawer>
  );
}
