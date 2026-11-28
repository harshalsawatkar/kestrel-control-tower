"use client";

import React from "react";
import { SectionCard, AlertBanner, MarkdownLite } from "@/components/ui";

export interface ExecutiveBriefBannerProps {
  periodLabel: string;
  regionLabel: string;
  briefText: string | null;
  briefError: string | null;
  onDismiss: () => void;
  onOpenSettings: () => void;
}

export function ExecutiveBriefBanner({
  periodLabel,
  regionLabel,
  briefText,
  briefError,
  onDismiss,
  onOpenSettings,
}: ExecutiveBriefBannerProps) {
  if (!briefText && !briefError) return null;

  return (
    <SectionCard
      title={`Executive Risk Brief · ${periodLabel} · ${regionLabel}`}
      accent="blue"
      className="border-[#d2e3fc]"
      action={{ label: "Dismiss", onClick: onDismiss }}
    >
      {briefError ? (
        <AlertBanner
          tone="critical"
          action={
            <button
              type="button"
              onClick={onOpenSettings}
              className="underline font-semibold cursor-pointer"
            >
              Configure AI Key
            </button>
          }
        >
          {briefError}
        </AlertBanner>
      ) : (
        briefText && <MarkdownLite content={briefText} />
      )}
    </SectionCard>
  );
}
