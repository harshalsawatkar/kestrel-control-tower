"use client";

import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faXmark } from "@fortawesome/free-solid-svg-icons";

export type DrawerIconTone = "blue" | "amber" | "red" | "green";

const ICON_TONE_CLASSES: Record<DrawerIconTone, string> = {
  blue: "bg-[#e8f0fe] text-[#1a73e8]",
  amber: "bg-[#fef7e0] text-[#e37400]",
  red: "bg-[#fce8e6] text-[#d93025]",
  green: "bg-[#e6f4ea] text-[#1e8e3e]",
};

export interface SlideOverDrawerProps {
  open: boolean;
  onClose: () => void;
  side?: "left" | "right";
  widthClass?: string;
  icon?: IconDefinition;
  iconTone?: DrawerIconTone;
  brandLetter?: string;
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  headerActions?: React.ReactNode;
  subHeader?: React.ReactNode;
  footer?: React.ReactNode;
  bodyClassName?: string;
  children: React.ReactNode;
}

export function SlideOverDrawer({
  open,
  onClose,
  side = "right",
  widthClass = "max-w-2xl",
  icon,
  iconTone = "blue",
  brandLetter,
  title,
  subtitle,
  badge,
  headerActions,
  subHeader,
  footer,
  bodyClassName = "flex-1 overflow-y-auto p-6 bg-[#f8fafd]",
  children,
}: SlideOverDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const isLeft = side === "left";

  return (
    <AnimatePresence>
      {open && (
        <div
          className={`fixed inset-0 z-50 flex overflow-hidden ${
            isLeft ? "justify-start" : "justify-end"
          }`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/35 backdrop-blur-2xs"
          />

          <motion.aside
            initial={{ x: isLeft ? "-100%" : "100%" }}
            animate={{ x: 0 }}
            exit={{ x: isLeft ? "-100%" : "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 320 }}
            className={`relative flex h-full w-full ${widthClass} flex-col bg-white shadow-2xl ${
              isLeft ? "border-r border-[#dadce0]" : "border-l border-[#dadce0]"
            }`}
          >
            {/* Consistent Drawer Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[#dadce0] bg-white px-5 py-3.5">
              <div className="flex items-center space-x-3 min-w-0">
                {brandLetter ? (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1a73e8] text-xs font-bold text-white shadow-2xs">
                    {brandLetter}
                  </div>
                ) : (
                  icon && (
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${ICON_TONE_CLASSES[iconTone]}`}
                    >
                      <FontAwesomeIcon icon={icon} className="w-4 h-4" />
                    </div>
                  )
                )}

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-[#202124] truncate">{title}</h2>
                    {badge}
                  </div>
                  {subtitle && <p className="text-xs text-[#5f6368] truncate">{subtitle}</p>}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {headerActions}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close drawer"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f1f3f4] hover:text-[#202124] transition-colors cursor-pointer"
                >
                  <FontAwesomeIcon icon={faXmark} className="w-4 h-4" />
                </button>
              </div>
            </div>

            {subHeader}

            {/* Drawer Body */}
            <div className={bodyClassName}>{children}</div>

            {/* Optional Drawer Footer */}
            {footer && (
              <div className="border-t border-[#dadce0] bg-[#f8fafd] px-5 py-3">{footer}</div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
