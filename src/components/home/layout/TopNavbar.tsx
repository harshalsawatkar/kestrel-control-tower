"use client";

import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBars,
  faSearch,
  faSpinner,
  faShieldHalved,
  faFileLines,
  faChevronDown,
  faLock,
} from "@fortawesome/free-solid-svg-icons";
import { PERIOD_RANGES, type GlobalFilters, type PeriodKey, type UnitMode } from "@/lib/types";
import type { ProviderStatus, RuntimeAiConfig } from "@/lib/ai/model";
import { useAuth } from "@/lib/auth/context";
import { LENS_NAVIGATION_ITEMS, type ActiveLensTab, type RegionMetaRow } from "../types";
import { AccountMenu } from "./AccountMenu";

interface FilterSelectChipProps {
  ariaLabel: string;
  value: string;
  disabled?: boolean;
  locked?: boolean;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}

function FilterSelectChip({
  ariaLabel,
  value,
  disabled = false,
  locked = false,
  options,
  onChange,
}: FilterSelectChipProps) {
  return (
    <div className="relative">
      <select
        aria-label={ariaLabel}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={`h-8 rounded-full border border-[#dadce0] bg-white pl-3 pr-7 text-xs font-medium text-[#202124] hover:bg-[#f8fafd] focus:outline-none focus:ring-1 focus:ring-[#1a73e8] cursor-pointer appearance-none shadow-2xs ${
          disabled ? "opacity-90 bg-[#f8fafd] cursor-not-allowed" : ""
        }`}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <FontAwesomeIcon
        icon={locked ? faLock : faChevronDown}
        className="w-2.5 h-2.5 text-[#80868b] absolute right-2.5 top-3 pointer-events-none"
      />
    </div>
  );
}

export interface TopNavbarProps {
  activeTab: ActiveLensTab;
  loading: boolean;
  filters: GlobalFilters;
  regions: RegionMetaRow[];
  dqCaveatCount: number;
  briefLoading: boolean;
  aiStatus?: ProviderStatus;
  aiConfig?: RuntimeAiConfig;
  onOpenNavDrawer: () => void;
  onOpenCopilot: () => void;
  onUpdateFilter: <K extends keyof GlobalFilters>(key: K, val: GlobalFilters[K]) => void;
  onGenerateBrief: () => void;
  onOpenDqDrawer: () => void;
  onOpenAdminDrawer: () => void;
}

export function TopNavbar({
  activeTab,
  loading,
  filters,
  regions,
  dqCaveatCount,
  briefLoading,
  aiStatus,
  aiConfig,
  onOpenNavDrawer,
  onOpenCopilot,
  onUpdateFilter,
  onGenerateBrief,
  onOpenDqDrawer,
  onOpenAdminDrawer,
}: TopNavbarProps) {
  const { user, permissions } = useAuth();
  const activeLens = LENS_NAVIGATION_ITEMS.find((i) => i.id === activeTab);

  const periodOptions = Object.values(PERIOD_RANGES).map((p) => ({
    value: p.key,
    label: p.label,
  }));

  const regionOptions = [
    ...(permissions.view_all_regions ? [{ value: "ALL", label: "All India (5 Regions)" }] : []),
    ...regions.map((r) => ({
      value: r.region_name,
      label: `${r.region_name} (${r.regional_manager})`,
    })),
  ];

  const unitOptions: { value: UnitMode; label: string }[] = [
    { value: "CASE", label: "Cases" },
    { value: "EACH", label: "Eaches" },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-[#dadce0] shadow-xs">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-3 px-4 lg:px-6">
        {/* Left: Drawer Trigger + Brand + Active Lens Pill */}
        <div className="flex items-center space-x-3 shrink-0">
          <button
            type="button"
            onClick={onOpenNavDrawer}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f1f3f4] hover:text-[#202124] transition-colors cursor-pointer"
            title="Open Navigation Menu"
            aria-label="Open Navigation Menu"
          >
            <FontAwesomeIcon icon={faBars} className="w-4 h-4" />
          </button>

          <div className="flex items-center space-x-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1a73e8] font-bold text-xs text-white shadow-2xs">
              K
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-sm font-semibold tracking-tight text-[#202124]">
                Kestrel Control Tower
              </span>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#f1f3f4] text-[#5f6368] border border-[#dadce0]">
                {activeLens?.label || "Command Center"}
              </span>
              {loading && (
                <FontAwesomeIcon icon={faSpinner} className="w-3 h-3 text-[#1a73e8] animate-spin" />
              )}
            </div>
          </div>
        </div>

        {/* Center: Copilot Search Trigger Pill */}
        <div className="flex-1 max-w-md mx-2 hidden md:block">
          <button
            type="button"
            onClick={onOpenCopilot}
            className="flex h-8 w-full items-center space-x-2.5 rounded-full bg-[#f1f3f4] px-3.5 text-xs text-[#5f6368] hover:bg-[#e8eaed] hover:text-[#202124] transition-all border border-transparent hover:border-[#dadce0] cursor-pointer"
          >
            <FontAwesomeIcon icon={faSearch} className="w-3 h-3 text-[#5f6368] shrink-0" />
            <span className="flex-1 text-left truncate">
              Search outlets, routes, or ask plain English questions...
            </span>
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-[#dadce0] text-[10px] font-mono text-[#80868b] shadow-2xs shrink-0">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Right: Uniform 32px Operational Controls */}
        <div className="flex items-center space-x-2 shrink-0">
          <FilterSelectChip
            ariaLabel="Select Period"
            value={filters.period}
            options={periodOptions}
            onChange={(v) => onUpdateFilter("period", v as PeriodKey)}
          />

          <FilterSelectChip
            ariaLabel="Select Region"
            value={filters.region}
            disabled={!permissions.view_all_regions && Boolean(user.assignedRegion)}
            locked={!permissions.view_all_regions}
            options={regionOptions}
            onChange={(v) => onUpdateFilter("region", v)}
          />

          {/* Cases <-> Eaches Segmented Pill */}
          <div className="flex h-8 items-center rounded-full border border-[#dadce0] bg-[#f1f3f4] p-0.5 text-xs shadow-2xs">
            {unitOptions.map((u) => {
              const active = filters.unit === u.value;
              return (
                <button
                  key={u.value}
                  type="button"
                  onClick={() => onUpdateFilter("unit", u.value)}
                  className={`h-7 rounded-full px-2.5 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-white text-[#1a73e8] shadow-xs"
                      : "text-[#5f6368] hover:text-[#202124]"
                  }`}
                >
                  {u.label}
                </button>
              );
            })}
          </div>

          {/* DQ Governance Trigger */}
          <button
            type="button"
            onClick={onOpenDqDrawer}
            className="flex h-8 items-center space-x-1.5 rounded-full border border-[#feefc3] bg-[#fef7e0] px-3 text-xs font-semibold text-[#e37400] hover:bg-[#feefc3] transition-colors cursor-pointer shadow-2xs"
            title="View Data Quality & Semantic Governance Ledger"
          >
            <FontAwesomeIcon icon={faShieldHalved} className="w-3 h-3 text-[#e37400]" />
            <span className="hidden sm:inline">{dqCaveatCount} Caveats</span>
          </button>

          {/* 60s Morning Brief Trigger */}
          <button
            type="button"
            onClick={onGenerateBrief}
            disabled={briefLoading}
            className="hidden lg:flex h-8 items-center space-x-1.5 rounded-full border border-[#dadce0] bg-white px-3 text-xs font-medium text-[#1a73e8] hover:bg-[#f8fafd] transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
            title="Generate 60s AI Morning Risk Brief"
          >
            <FontAwesomeIcon
              icon={briefLoading ? faSpinner : faFileLines}
              className={`w-3 h-3 ${briefLoading ? "animate-spin" : ""}`}
            />
            <span>60s Brief</span>
          </button>

          {/* User Account & Persona Menu */}
          <AccountMenu
            aiStatus={aiStatus}
            aiConfig={aiConfig}
            onOpenSettings={onOpenAdminDrawer}
          />
        </div>
      </div>
    </header>
  );
}
