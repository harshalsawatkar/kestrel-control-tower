"use client";

import React from "react";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faTriangleExclamation,
  faCircleInfo,
  faCircleCheck,
} from "@fortawesome/free-solid-svg-icons";

export type BannerTone = "warning" | "critical" | "info" | "success";

const BANNER_STYLES: Record<BannerTone, { box: string; defaultIcon: IconDefinition }> = {
  warning: {
    box: "border-[#feefc3] bg-[#fef7e0] text-[#e37400]",
    defaultIcon: faTriangleExclamation,
  },
  critical: {
    box: "border-[#fad2cf] bg-[#fce8e6] text-[#d93025]",
    defaultIcon: faTriangleExclamation,
  },
  info: {
    box: "border-[#d2e3fc] bg-[#e8f0fe] text-[#1a73e8]",
    defaultIcon: faCircleInfo,
  },
  success: {
    box: "border-[#ceead6] bg-[#e6f4ea] text-[#1e8e3e]",
    defaultIcon: faCircleCheck,
  },
};

export interface AlertBannerProps {
  tone?: BannerTone;
  icon?: IconDefinition;
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}

export function AlertBanner({
  tone = "warning",
  icon,
  title,
  action,
  children,
}: AlertBannerProps) {
  const style = BANNER_STYLES[tone];
  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-[11px] leading-relaxed ${style.box}`}
    >
      <div className="flex items-start gap-2">
        <FontAwesomeIcon icon={icon || style.defaultIcon} className="mt-0.5 w-3.5 h-3.5 shrink-0" />
        <div>
          {title && <strong className="font-semibold mr-1">{title}</strong>}
          {children}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
