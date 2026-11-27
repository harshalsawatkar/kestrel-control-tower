"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faXmark,
  faLayerGroup,
  faTruckFast,
  faSnowflake,
  faIndianRupeeSign,
  faTag,
  faLock,
  faFileLines,
  faShieldHalved,
  faBuilding,
} from "@fortawesome/free-solid-svg-icons";
import { useAuth } from "@/lib/auth/context";

type ActiveTab = "OVERVIEW" | "SERVICE" | "COLD_CHAIN" | "MONEY" | "PRICE";

interface NavigationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenBrief: () => void;
  onOpenDqAudit: () => void;
  dqCaveatCount: number;
}

export function NavigationDrawer({
  isOpen,
  onClose,
  activeTab,
  onSelectTab,
  onOpenBrief,
  onOpenDqAudit,
  dqCaveatCount,
}: NavigationDrawerProps) {
  const { user, permissions } = useAuth();

  const navItems: {
    id: ActiveTab;
    label: string;
    icon: typeof faLayerGroup;
    description: string;
    restricted?: boolean;
  }[] = [
    {
      id: "OVERVIEW",
      label: "Command Center",
      icon: faLayerGroup,
      description: "Executive 6 KPIs & 2x2 immediate worst performers",
    },
    {
      id: "SERVICE",
      label: "1. Service & Catalog",
      icon: faTruckFast,
      description: "Fill rate, OTIF, outlet shortages & discontinued SKUs",
    },
    {
      id: "COLD_CHAIN",
      label: "2. Cold Chain & Expiry",
      icon: faSnowflake,
      description: "Temperature excursions, reefer mismatches & shelf-life",
    },
    {
      id: "MONEY",
      label: "3. Money & Carriers",
      icon: faIndianRupeeSign,
      description: "Partner API freight bills, fuel surcharges & return leakage",
      restricted: !permissions.view_financial_leakage,
    },
    {
      id: "PRICE",
      label: "4. Shelf Price (BazaarPulse)",
      icon: faTag,
      description: "Competitive shelf discount gaps across 4 major cities",
      restricted: !permissions.view_competitor_pricing,
    },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          {/* Backdrop Blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/30 backdrop-blur-2xs"
          />

          {/* Slide-Over Navigation Panel */}
          <motion.aside
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="relative flex h-full w-full max-w-xs flex-col border-r border-[#dadce0] bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#dadce0] px-5 py-3.5">
              <div className="flex items-center space-x-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1a73e8] text-xs font-bold text-white shadow-xs">
                  K
                </div>
                <div>
                  <h2 className="text-xs font-bold text-[#202124]">Kestrel Provisions</h2>
                  <p className="text-[10px] text-[#5f6368]">Supply Chain Control Tower</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-7 w-7 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f1f3f4] hover:text-[#202124] transition-colors cursor-pointer"
              >
                <FontAwesomeIcon icon={faXmark} className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Navigation Lenses List */}
            <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-[#80868b]">
                Operational Lenses
              </div>

              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      onClose();
                    }}
                    className={`group flex w-full items-start space-x-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[#e8f0fe] text-[#1a73e8]"
                        : "text-[#3c4043] hover:bg-[#f8fafd] hover:text-[#202124]"
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                        isActive
                          ? "bg-[#1a73e8] text-white"
                          : "bg-[#f1f3f4] text-[#5f6368] group-hover:bg-[#e8eaed] group-hover:text-[#202124]"
                      }`}
                    >
                      <FontAwesomeIcon icon={item.icon} className="w-3.5 h-3.5" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold truncate">{item.label}</span>
                        {item.restricted && (
                          <FontAwesomeIcon
                            icon={faLock}
                            className="w-2.5 h-2.5 text-[#80868b] shrink-0 ml-1"
                            title="Restricted by policy"
                          />
                        )}
                      </div>
                      <p className="text-[10px] text-[#5f6368] line-clamp-1 leading-normal">
                        {item.description}
                      </p>
                    </div>
                  </button>
                );
              })}

              {/* Utility Actions */}
              <div className="pt-4 mt-2 border-t border-[#f1f3f4] space-y-1">
                <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-[#80868b]">
                  Executive Tools
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBrief();
                  }}
                  className="flex w-full items-center space-x-3 rounded-xl px-3 py-2 text-xs font-medium text-[#3c4043] hover:bg-[#f8fafd] hover:text-[#1a73e8] transition-colors cursor-pointer"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#e8f0fe] text-[#1a73e8]">
                    <FontAwesomeIcon icon={faFileLines} className="w-3.5 h-3.5" />
                  </div>
                  <span>Generate 60s Morning Brief</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDqAudit();
                  }}
                  className="flex w-full items-center space-x-3 rounded-xl px-3 py-2 text-xs font-medium text-[#3c4043] hover:bg-[#f8fafd] hover:text-[#e37400] transition-colors cursor-pointer"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#fef7e0] text-[#e37400]">
                    <FontAwesomeIcon icon={faShieldHalved} className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex items-center justify-between flex-1">
                    <span>Data Quality Ledger</span>
                    <span className="rounded-full bg-[#fef7e0] px-1.5 py-0.5 text-[10px] font-bold text-[#e37400]">
                      {dqCaveatCount}
                    </span>
                  </div>
                </button>
              </div>
            </div>

            {/* User Session Footer */}
            <div className="border-t border-[#dadce0] bg-[#f8fafd] p-3">
              <div className="flex items-center space-x-2.5">
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white shadow-2xs"
                  style={{ backgroundColor: user.avatarBgColor }}
                >
                  {user.avatarInitials}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#202124] truncate">{user.name}</div>
                  <div className="text-[10px] text-[#5f6368] truncate">{user.title}</div>
                </div>
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
