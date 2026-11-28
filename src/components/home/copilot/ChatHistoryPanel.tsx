"use client";

import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faClockRotateLeft,
  faTrashCan,
  faMessage,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import type { ChatSessionSummary } from "@/lib/chat-history-db";

export interface ChatHistoryPanelProps {
  sessions: ChatSessionSummary[];
  activeSessionId: string;
  loadingId: string | null;
  onSelectSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
  onClearAll: () => void;
  onClose: () => void;
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diffMs) || diffMs < 45_000) return "Just now";
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function ChatHistoryPanel({
  sessions,
  activeSessionId,
  loadingId,
  onSelectSession,
  onDeleteSession,
  onClearAll,
  onClose,
}: ChatHistoryPanelProps) {
  return (
    <aside className="w-64 sm:w-72 shrink-0 border-r border-[#dadce0]/80 bg-[#f8fafd]/95 flex flex-col h-full">
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#dadce0]/80 bg-white/70">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#202124]">
          <FontAwesomeIcon icon={faClockRotateLeft} className="w-3 h-3 text-[#1a73e8]" />
          <span>Saved Chats ({sessions.length})</span>
        </div>
        <div className="flex items-center gap-1">
          {sessions.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="text-[10px] font-medium text-[#5f6368] hover:text-[#d93025] px-1.5 py-0.5 rounded hover:bg-[#fce8e6]/60 transition-colors cursor-pointer"
              title="Clear all saved history for this persona"
            >
              Clear all
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#e8eaed] hover:text-[#202124] cursor-pointer"
            aria-label="Close history panel"
          >
            <FontAwesomeIcon icon={faXmark} className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {sessions.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-1.5">
            <FontAwesomeIcon icon={faMessage} className="w-5 h-5 text-[#bdc1c6]" />
            <p className="text-xs font-medium text-[#5f6368]">No saved chats yet</p>
            <p className="text-[11px] text-[#80868b]">
              Conversations are automatically stored in the local SQLite database.
            </p>
          </div>
        ) : (
          sessions.map((s) => {
            const active = s.id === activeSessionId;
            const isLoading = loadingId === s.id;
            return (
              <div
                key={s.id}
                className={`group flex items-start justify-between gap-1.5 rounded-xl p-2.5 text-left transition-colors ${
                  active
                    ? "bg-[#e8f0fe] text-[#1a73e8] border border-[#d2e3fc]"
                    : "hover:bg-white border border-transparent hover:border-[#dadce0]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSession(s.id)}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <div
                    className={`text-xs font-medium line-clamp-2 leading-snug ${
                      active ? "text-[#1a73e8]" : "text-[#202124]"
                    }`}
                  >
                    {s.title}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-[10px] text-[#5f6368] font-mono">
                    <span>{isLoading ? "Loading..." : formatRelativeTime(s.updatedAt)}</span>
                    <span>·</span>
                    <span>{s.messageCount} msgs</span>
                    <span>·</span>
                    <span className="truncate">{s.region}</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSession(s.id);
                  }}
                  title="Delete chat"
                  aria-label="Delete chat"
                  className="opacity-0 group-hover:opacity-100 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#80868b] hover:bg-[#fce8e6] hover:text-[#d93025] transition-all cursor-pointer"
                >
                  <FontAwesomeIcon icon={faTrashCan} className="w-2.5 h-2.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      <div className="px-3 py-2 border-t border-[#dadce0]/70 bg-white/60 text-[10px] text-[#80868b] font-mono truncate">
        Local DB: .cache/copilot_history.db
      </div>
    </aside>
  );
}
