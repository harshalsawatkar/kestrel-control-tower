"use client";

import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faSearch,
  faXmark,
  faMinus,
  faUpRightAndDownLeftFromCenter,
  faDownLeftAndUpRightToCenter,
  faSpinner,
} from "@fortawesome/free-solid-svg-icons";

export type WindowDisplayMode = "pill" | "normal" | "maximized";

export interface FloatingGlassWindowProps {
  mode: WindowDisplayMode;
  onModeChange: (mode: WindowDisplayMode) => void;
  onCancelClose: () => void;
  pillPlaceholder?: string;
  pillStatusBadge?: React.ReactNode;
  isBusy?: boolean;
  shortcutHint?: string;
  title: string;
  subtitle?: string;
  headerBadge?: React.ReactNode;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export function FloatingGlassWindow({
  mode,
  onModeChange,
  onCancelClose,
  pillPlaceholder = "Search outlets, routes, or ask plain English questions...",
  pillStatusBadge,
  isBusy = false,
  shortcutHint = "⌘K",
  title,
  subtitle,
  headerBadge,
  headerActions,
  children,
}: FloatingGlassWindowProps) {
  useEffect(() => {
    if (mode === "pill") return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onModeChange("pill");
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [mode, onModeChange]);

  const isMaximized = mode === "maximized";

  return (
    <>
      {/* Collapsed State: Floating Bottom-Center Glassmorphic Pill */}
      <AnimatePresence>
        {mode === "pill" && (
          <motion.div
            key="floating-copilot-pill"
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.95 }}
            transition={{ type: "spring", damping: 26, stiffness: 340 }}
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-[min(92vw,560px)]"
          >
            <button
              type="button"
              onClick={() => onModeChange("normal")}
              aria-label={pillPlaceholder}
              className="group flex w-full items-center gap-3 rounded-full border border-white/85 bg-white/72 backdrop-blur-xl px-4 py-2.5 text-left ring-1 ring-[#dadce0]/85 shadow-[0_12px_36px_rgba(26,115,232,0.16),0_4px_12px_rgba(32,33,36,0.08)] hover:bg-white/90 hover:ring-[#1a73e8]/50 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1a73e8]/12 text-[#1a73e8] group-hover:bg-[#1a73e8] group-hover:text-white transition-colors">
                <FontAwesomeIcon
                  icon={isBusy ? faSpinner : faSearch}
                  className={`w-3.5 h-3.5 ${isBusy ? "animate-spin" : ""}`}
                />
              </span>

              <span className="flex-1 truncate text-xs font-medium text-[#3c4043] group-hover:text-[#202124]">
                {pillPlaceholder}
              </span>

              {pillStatusBadge && <span className="shrink-0">{pillStatusBadge}</span>}

              <kbd className="hidden sm:inline-flex items-center rounded-full bg-white/85 border border-[#dadce0] px-2 py-0.5 text-[10px] font-mono font-medium text-[#5f6368] shadow-2xs shrink-0">
                {shortcutHint}
              </kbd>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Expanded State: Centered iOS / macOS Glassmorphic Window */}
      <AnimatePresence>
        {mode !== "pill" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5">
            {/* Frosted Backdrop */}
            <motion.div
              key="floating-window-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => onModeChange("pill")}
              className="fixed inset-0 bg-[#202124]/25 backdrop-blur-xs"
            />

            {/* Centered Glassmorphic Window */}
            <motion.section
              key="floating-window-shell"
              role="dialog"
              aria-modal="true"
              aria-label={title}
              initial={{ opacity: 0, y: 40, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 36, scale: 0.93 }}
              transition={{ type: "spring", damping: 28, stiffness: 320 }}
              className={`relative z-10 flex flex-col overflow-hidden border border-white/90 bg-white/88 backdrop-blur-2xl ring-1 ring-[#dadce0] shadow-[0_28px_80px_rgba(32,33,36,0.26)] transition-[width,height,border-radius] duration-300 ease-out ${
                isMaximized
                  ? "w-[min(98vw,1480px)] h-[93vh] rounded-2xl"
                  : "w-[min(94vw,860px)] h-[min(82vh,680px)] rounded-3xl"
              }`}
            >
              {/* iOS / macOS Window Titlebar */}
              <div
                onDoubleClick={() => onModeChange(isMaximized ? "normal" : "maximized")}
                className="flex items-center justify-between gap-3 border-b border-[#dadce0]/80 bg-white/75 backdrop-blur-md px-4 py-3 select-none"
              >
                {/* Left: iOS / macOS Traffic Lights (Cancel/Close, Minimize, Maximize) */}
                <div className="group flex items-center space-x-2 shrink-0">
                  <button
                    type="button"
                    onClick={onCancelClose}
                    title="Close & clear current view"
                    aria-label="Close window"
                    className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#ff5f57] border border-[#e0443e] text-[#4d0000] transition-transform hover:scale-110 cursor-pointer"
                  >
                    <FontAwesomeIcon
                      icon={faXmark}
                      className="w-2 h-2 opacity-0 group-hover:opacity-100 transition-opacity"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => onModeChange("pill")}
                    title="Minimize to floating pill"
                    aria-label="Minimize window"
                    className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#febc2e] border border-[#d89e24] text-[#5c3c00] transition-transform hover:scale-110 cursor-pointer"
                  >
                    <FontAwesomeIcon
                      icon={faMinus}
                      className="w-2 h-2 opacity-0 group-hover:opacity-100 transition-opacity"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => onModeChange(isMaximized ? "normal" : "maximized")}
                    title={isMaximized ? "Restore standard window size" : "Maximize window"}
                    aria-label={isMaximized ? "Restore window size" : "Maximize window"}
                    className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#28c840] border border-[#1aab29] text-[#004d0d] transition-transform hover:scale-110 cursor-pointer"
                  >
                    <FontAwesomeIcon
                      icon={
                        isMaximized
                          ? faDownLeftAndUpRightToCenter
                          : faUpRightAndDownLeftFromCenter
                      }
                      className="w-2 h-2 opacity-0 group-hover:opacity-100 transition-opacity"
                    />
                  </button>
                </div>

                {/* Center: Window Title & Active Context */}
                <div className="flex flex-col items-center min-w-0 text-center">
                  <div className="flex items-center gap-2 max-w-full">
                    <span className="text-xs sm:text-sm font-semibold text-[#202124] truncate">
                      {title}
                    </span>
                    {headerBadge}
                  </div>
                  {subtitle && (
                    <span className="hidden sm:block text-[10px] text-[#5f6368] truncate max-w-md">
                      {subtitle}
                    </span>
                  )}
                </div>

                {/* Right: Custom Window Actions (History, New Chat, etc.) */}
                <div className="flex items-center gap-1.5 shrink-0">{headerActions}</div>
              </div>

              {/* Window Content Area */}
              <div className="flex-1 flex overflow-hidden">{children}</div>
            </motion.section>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
