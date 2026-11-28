"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isToolOrDynamicToolUIPart, type UIMessage } from "ai";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPaperPlane,
  faSpinner,
  faRobot,
  faUser,
  faBolt,
  faClockRotateLeft,
  faPlus,
} from "@fortawesome/free-solid-svg-icons";
import {
  FloatingGlassWindow,
  StatusBadge,
  AlertBanner,
  AccessRestrictedCard,
  MarkdownLite,
  type WindowDisplayMode,
} from "@/components/ui";
import { PERIOD_RANGES, type GlobalFilters } from "@/lib/types";
import type { ProviderStatus, RuntimeAiConfig } from "@/lib/ai/model";
import type { ChatSessionRecord, ChatSessionSummary } from "@/lib/chat-history-db";
import { useAuth } from "@/lib/auth/context";
import { ToolStepCard } from "./ToolStepCard";
import { ChatHistoryPanel } from "./ChatHistoryPanel";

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

function createSessionId(): string {
  return `chat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function extractFirstUserTitle(messages: UIMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user");
  if (!firstUser) return "Supply Chain Inquiry";
  if (firstUser.parts && firstUser.parts.length > 0) {
    const textPart = firstUser.parts.find((p) => p.type === "text");
    if (textPart && "text" in textPart && textPart.text.trim()) {
      return textPart.text.trim().slice(0, 110);
    }
  }
  const fallback = (firstUser as unknown as { text?: string }).text;
  return (fallback || "Supply Chain Inquiry").trim().slice(0, 110);
}

export interface CopilotFloatingDockProps {
  mode: WindowDisplayMode;
  onModeChange: (mode: WindowDisplayMode) => void;
  filters: GlobalFilters;
  aiStatus?: ProviderStatus;
  aiConfig: RuntimeAiConfig | undefined;
  hasAnyAiKey: boolean;
  onOpenAiSettings: () => void;
  initialQuestion?: string | null;
  onConsumedInitialQuestion?: () => void;
}

export function CopilotFloatingDock({
  mode,
  onModeChange,
  filters,
  aiStatus,
  aiConfig,
  hasAnyAiKey,
  onOpenAiSettings,
  initialQuestion,
  onConsumedInitialQuestion,
}: CopilotFloatingDockProps) {
  const { user, permissions } = useAuth();
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState<string>(createSessionId);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyList, setHistoryList] = useState<ChatSessionSummary[]>([]);
  const [loadingSessionId, setLoadingSessionId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { messages, sendMessage, status, error, setMessages } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/chat",
      body: { filters, aiConfig },
    }),
  });

  const isLoading = status === "submitted" || status === "streaming";

  const refreshHistoryList = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/chat/history?personaId=${encodeURIComponent(user.id)}`
      );
      if (res.ok) {
        const json = (await res.json()) as { sessions: ChatSessionSummary[] };
        setHistoryList(json.sessions || []);
      }
    } catch {
      // Non-blocking history fetch
    }
  }, [user.id]);

  // Load saved history list whenever persona changes or window opens
  useEffect(() => {
    refreshHistoryList();
  }, [refreshHistoryList, mode]);

  // Persist completed turns automatically to local SQLite database
  useEffect(() => {
    if (messages.length === 0 || isLoading) return;
    const title = extractFirstUserTitle(messages);
    const controller = new AbortController();

    fetch("/api/chat/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        id: sessionId,
        personaId: user.id,
        title,
        period: filters.period,
        region: filters.region,
        unit: filters.unit,
        messages,
      }),
    })
      .then((r) => {
        if (r.ok) refreshHistoryList();
      })
      .catch(() => {});

    return () => controller.abort();
  }, [messages, isLoading, sessionId, user.id, filters.period, filters.region, filters.unit, refreshHistoryList]);

  // Consume deep-link starter prompt queued from any dashboard table
  useEffect(() => {
    if (mode !== "pill" && initialQuestion && status !== "streaming") {
      const freshId = createSessionId();
      setSessionId(freshId);
      setMessages([]);
      sendMessage({ text: initialQuestion });
      if (onConsumedInitialQuestion) onConsumedInitialQuestion();
    }
  }, [mode, initialQuestion, status, sendMessage, setMessages, onConsumedInitialQuestion]);

  // Auto-scroll chat feed on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, status]);

  const handleStartNewChat = () => {
    setSessionId(createSessionId());
    setMessages([]);
    setInput("");
  };

  const handleCancelClose = () => {
    setHistoryOpen(false);
    setMessages([]);
    setInput("");
    setSessionId(createSessionId());
    onModeChange("pill");
  };

  const handleSelectHistorySession = async (id: string) => {
    setLoadingSessionId(id);
    try {
      const res = await fetch(`/api/chat/history?id=${encodeURIComponent(id)}`);
      if (res.ok) {
        const json = (await res.json()) as { session: ChatSessionRecord };
        if (json.session) {
          setSessionId(json.session.id);
          setMessages((json.session.messages || []) as UIMessage[]);
        }
      }
    } finally {
      setLoadingSessionId(null);
    }
  };

  const handleDeleteHistorySession = async (id: string) => {
    await fetch(`/api/chat/history?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (id === sessionId) {
      handleStartNewChat();
    }
    refreshHistoryList();
  };

  const handleClearAllHistory = async () => {
    await fetch(
      `/api/chat/history?personaId=${encodeURIComponent(user.id)}`,
      { method: "DELETE" }
    );
    handleStartNewChat();
    refreshHistoryList();
  };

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
    <FloatingGlassWindow
      mode={mode}
      onModeChange={onModeChange}
      onCancelClose={handleCancelClose}
      pillPlaceholder="Search outlets, routes, or ask plain English questions..."
      isBusy={isLoading}
      pillStatusBadge={
        messages.length > 0 ? (
          <StatusBadge label={`Resume (${messages.length})`} tone="info" mono />
        ) : undefined
      }
      title="Kestrel Intelligence Copilot"
      subtitle={`${periodLabel} · Region: ${filters.region} · Units: ${filters.unit}`}
      headerBadge={
        <StatusBadge
          label={hasAnyAiKey ? activeModel : "Key Required"}
          tone={hasAnyAiKey ? "success" : "warning"}
          mono
        />
      }
      headerActions={
        <>
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className={`flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
              historyOpen
                ? "border-[#1a73e8] bg-[#e8f0fe] text-[#1a73e8]"
                : "border-[#dadce0] bg-white/90 text-[#3c4043] hover:bg-[#f1f3f4]"
            }`}
            title="View previous chats stored in local SQLite DB"
          >
            <FontAwesomeIcon icon={faClockRotateLeft} className="w-3 h-3" />
            <span>History</span>
            {historyList.length > 0 && (
              <span className="rounded-full bg-[#f1f3f4] px-1.5 py-0.2 font-mono text-[10px] text-[#5f6368]">
                {historyList.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleStartNewChat}
            className="flex h-7 items-center gap-1 rounded-full border border-[#dadce0] bg-white/90 px-2.5 text-[11px] font-medium text-[#1a73e8] hover:bg-[#e8f0fe] transition-colors cursor-pointer"
            title="Start a new chat thread"
          >
            <FontAwesomeIcon icon={faPlus} className="w-2.5 h-2.5" />
            <span className="hidden sm:inline">New</span>
          </button>
        </>
      }
    >
      {/* Optional Left History Sidebar inside Window */}
      {historyOpen && (
        <ChatHistoryPanel
          sessions={historyList}
          activeSessionId={sessionId}
          loadingId={loadingSessionId}
          onSelectSession={handleSelectHistorySession}
          onDeleteSession={handleDeleteHistorySession}
          onClearAll={handleClearAllHistory}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      {/* Main Chat Pane */}
      {!permissions.access_ai_copilot ? (
        <div className="flex-1 p-6 flex items-center justify-center bg-[#f8fafd]/70">
          <AccessRestrictedCard
            moduleName="AI Intelligence Copilot"
            requiredPermission="access_ai_copilot"
            onOpenSettings={onOpenAiSettings}
          />
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-w-0 bg-[#f8fafd]/65">
          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-5">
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
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#dadce0] bg-white/95 p-4 shadow-2xs">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#202124] mb-1">
                    <FontAwesomeIcon icon={faBolt} className="w-3.5 h-3.5 text-[#1a73e8]" />
                    <span>Ask Plain-English Supply Chain Questions</span>
                  </div>
                  <p className="text-xs text-[#5f6368] leading-relaxed">
                    Resolves questions using AST-guarded DuckDB SQL, fuzzy entity lookups, variance
                    decomposition, and data quality caveats. Every conversation is automatically
                    saved to local history.
                  </p>
                </div>

                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5f6368] mb-2 px-1">
                    Illustrative Executive Questions
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {STARTER_PROMPTS.map((prompt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => sendMessage({ text: prompt })}
                        className="rounded-xl border border-[#dadce0] bg-white/95 p-2.5 text-left text-xs text-[#3c4043] hover:border-[#1a73e8] hover:bg-[#e8f0fe] hover:text-[#1a73e8] transition-all cursor-pointer shadow-2xs"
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
                      className={`max-w-[92%] rounded-2xl p-4 text-xs shadow-2xs ${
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

          <form
            onSubmit={handleSubmit}
            className="border-t border-[#dadce0]/80 bg-white/85 backdrop-blur-md p-3.5"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Search outlets, routes, or ask plain English questions..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={isLoading}
                className="flex-1 rounded-full border border-[#dadce0] bg-white px-4 py-2.5 text-xs text-[#202124] placeholder-[#80868b] focus:border-[#1a73e8] focus:outline-none focus:ring-2 focus:ring-[#1a73e8]/20 transition-all disabled:opacity-50 shadow-2xs"
              />
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1a73e8] text-white hover:bg-[#1557b0] transition-colors disabled:opacity-40 cursor-pointer shadow-xs shrink-0"
              >
                <FontAwesomeIcon icon={faPaperPlane} className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </div>
      )}
    </FloatingGlassWindow>
  );
}
