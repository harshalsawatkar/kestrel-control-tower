"use client";

import React from "react";
import { useAuth } from "@/lib/auth/context";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faShieldHalved, faArrowRight, faUserGear } from "@fortawesome/free-solid-svg-icons";

export interface AccessRestrictedCardProps {
  moduleName: string;
  requiredPermission: string;
  onOpenSettings?: () => void;
}

export function AccessRestrictedCard({
  moduleName,
  requiredPermission,
  onOpenSettings,
}: AccessRestrictedCardProps) {
  const { user, switchPersona } = useAuth();

  return (
    <div className="w-full p-8 rounded-2xl bg-white border border-[#dadce0] shadow-xs flex flex-col items-center text-center my-4">
      <div className="w-12 h-12 rounded-full bg-[#fce8e6] text-[#d93025] flex items-center justify-center mb-3">
        <FontAwesomeIcon icon={faShieldHalved} className="w-6 h-6" />
      </div>

      <h3 className="text-base font-semibold text-[#202124] mb-1">Access Restricted by Policy</h3>

      <p className="text-xs text-[#5f6368] max-w-md mb-4 leading-relaxed">
        Your current role (<span className="font-semibold text-[#202124]">{user.title}</span>) does
        not have the policy permission (
        <code className="px-1.5 py-0.5 rounded bg-[#f1f3f4] font-mono text-[11px] text-[#3c4043]">
          {requiredPermission}
        </code>
        ) required to view <span className="font-medium text-[#202124]">{moduleName}</span>.
      </p>

      <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
        <button
          type="button"
          onClick={() => switchPersona("divya")}
          className="px-3.5 py-2 rounded-lg bg-[#1a73e8] hover:bg-[#1557b0] text-white text-xs font-medium flex items-center space-x-2 transition-colors cursor-pointer shadow-xs"
        >
          <span>Switch to Divya Raghavan (Super Admin)</span>
          <FontAwesomeIcon icon={faArrowRight} className="w-3 h-3" />
        </button>

        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="px-3.5 py-2 rounded-lg bg-white border border-[#dadce0] hover:bg-[#f1f3f4] text-[#3c4043] text-xs font-medium flex items-center space-x-1.5 transition-colors cursor-pointer"
          >
            <FontAwesomeIcon icon={faUserGear} className="w-3.5 h-3.5 text-[#5f6368]" />
            <span>View IAM Policies</span>
          </button>
        )}
      </div>

      <p className="text-[11px] text-[#80868b] mt-4">
        Policy governed by Head of Supply Chain Operations · Kestrel Provisions IAM
      </p>
    </div>
  );
}
