"use client";

import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faLock, faFileLines, faShieldHalved } from "@fortawesome/free-solid-svg-icons";
import { useAuth } from "@/lib/auth/context";
import { SlideOverDrawer } from "@/components/ui";
import { LENS_NAVIGATION_ITEMS, type ActiveLensTab } from "../types";

export interface NavigationDrawerProps {
  open: boolean;
  onClose: () => void;
  activeTab: ActiveLensTab;
  onSelectTab: (tab: ActiveLensTab) => void;
  onOpenBrief: () => void;
  onOpenDqAudit: () => void;
  dqCaveatCount: number;
}

export function NavigationDrawer({
  open,
  onClose,
  activeTab,
  onSelectTab,
  onOpenBrief,
  onOpenDqAudit,
  dqCaveatCount,
}: NavigationDrawerProps) {
  const { user, permissions } = useAuth();

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      side="left"
      widthClass="max-w-xs"
      brandLetter="K"
      title="Kestrel Provisions"
      subtitle="Supply Chain Control Tower"
      bodyClassName="flex-1 overflow-y-auto px-3 py-4 space-y-1 bg-white"
      footer={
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
      }
    >
      <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-[#80868b]">
        Operational Lenses
      </div>

      {LENS_NAVIGATION_ITEMS.map((item) => {
        const isActive = activeTab === item.id;
        const restricted = item.requiredPermission
          ? !permissions[item.requiredPermission]
          : false;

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
                {restricted && (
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
    </SlideOverDrawer>
  );
}
