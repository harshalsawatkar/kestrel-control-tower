"use client";

import React from "react";

export type SectionAccent = "neutral" | "blue" | "red" | "amber" | "green";

const ACCENT_TITLE_CLASSES: Record<SectionAccent, string> = {
  neutral: "text-[#202124]",
  blue: "text-[#1a73e8]",
  red: "text-[#d93025]",
  amber: "text-[#e37400]",
  green: "text-[#1e8e3e]",
};

export interface SectionCardProps {
  title: string;
  subtitle?: string;
  accent?: SectionAccent;
  action?: {
    label: string;
    onClick: () => void;
  };
  headerRight?: React.ReactNode;
  banner?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export const SectionCard = React.memo(function SectionCard({
  title,
  subtitle,
  accent = "neutral",
  action,
  headerRight,
  banner,
  className = "",
  children,
}: SectionCardProps) {
  return (
    <section
      className={`rounded-2xl border border-[#dadce0] bg-white p-5 shadow-2xs flex flex-col ${className}`}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className={`text-xs font-bold uppercase tracking-wider ${ACCENT_TITLE_CLASSES[accent]}`}>
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-[11px] text-[#5f6368]">{subtitle}</p>}
        </div>

        {(action || headerRight) && (
          <div className="flex items-center gap-2 shrink-0">
            {headerRight}
            {action && (
              <button
                type="button"
                onClick={action.onClick}
                className="text-[11px] font-semibold text-[#1a73e8] hover:underline cursor-pointer whitespace-nowrap"
              >
                {action.label}
              </button>
            )}
          </div>
        )}
      </div>

      {banner && <div className="mb-3">{banner}</div>}

      <div className="flex-1">{children}</div>
    </section>
  );
});
