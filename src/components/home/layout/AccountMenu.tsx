"use client";

import React, { useState, useRef, useEffect } from "react";
import { useAuth } from "@/lib/auth/context";
import type { ProviderStatus, RuntimeAiConfig } from "@/lib/ai/model";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faSliders,
  faRightFromBracket,
  faCircleCheck,
  faBuilding,
  faTriangleExclamation,
} from "@fortawesome/free-solid-svg-icons";

export interface AccountMenuProps {
  aiStatus?: ProviderStatus;
  aiConfig?: RuntimeAiConfig;
  onOpenSettings: () => void;
}

export function AccountMenu({ aiStatus, aiConfig, onOpenSettings }: AccountMenuProps) {
  const { user, allPersonas, switchPersona, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const aiReady = Boolean(aiConfig?.apiKey || aiStatus?.configured);
  const activeModelLabel =
    aiConfig?.model || aiStatus?.defaultModel || "Configure AI Key in Settings";

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="flex items-center justify-center w-8 h-8 rounded-full text-white font-medium text-xs shadow-sm hover:ring-2 hover:ring-offset-2 hover:ring-[#1a73e8] transition-all cursor-pointer select-none"
        style={{ backgroundColor: user.avatarBgColor }}
        title={`${user.name} (${user.role})`}
        aria-label="Account & Persona Menu"
      >
        {user.avatarInitials}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-[#dadce0] p-4 z-50 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex flex-col items-center text-center pb-4 border-b border-[#e8eaed]">
            <div
              className="w-14 h-14 rounded-full flex items-center justify-center text-white text-lg font-semibold shadow-inner mb-2"
              style={{ backgroundColor: user.avatarBgColor }}
            >
              {user.avatarInitials}
            </div>
            <h3 className="text-sm font-semibold text-[#202124]">{user.name}</h3>
            <p className="text-xs text-[#5f6368] font-normal">{user.email}</p>
            <span className="mt-1.5 inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#e8f0fe] text-[#1a73e8]">
              {user.title}
            </span>
          </div>

          <div className="py-2.5 px-2 border-b border-[#e8eaed] space-y-1 text-xs">
            <div className="flex items-center text-[#5f6368]">
              <FontAwesomeIcon icon={faBuilding} className="w-3.5 h-3.5 mr-2 text-[#80868b]" />
              <span className="truncate">Kestrel Provisions Pvt Ltd</span>
            </div>
            <div
              className={`flex items-center font-medium ${
                aiReady ? "text-[#1e8e3e]" : "text-[#e37400]"
              }`}
            >
              <FontAwesomeIcon
                icon={aiReady ? faCircleCheck : faTriangleExclamation}
                className="w-3.5 h-3.5 mr-2 shrink-0"
              />
              <span className="truncate">
                {aiReady ? `AI Active (${activeModelLabel})` : "No AI Key Configured"}
              </span>
            </div>
          </div>

          <div className="py-3 border-b border-[#e8eaed]">
            <div className="text-[11px] font-medium text-[#5f6368] uppercase tracking-wider mb-2 px-1">
              Switch Persona (Evaluator Mode)
            </div>
            <div className="space-y-1">
              {allPersonas.slice(0, 5).map((p) => {
                const isCurrent = p.id === user.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      switchPersona(p.id);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors text-left cursor-pointer ${
                      isCurrent
                        ? "bg-[#e8f0fe] text-[#1a73e8] font-medium"
                        : "text-[#3c4043] hover:bg-[#f1f3f4]"
                    }`}
                  >
                    <div className="flex items-center space-x-2 truncate">
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[10px] shrink-0 font-medium"
                        style={{ backgroundColor: p.avatarBgColor }}
                      >
                        {p.avatarInitials}
                      </span>
                      <span className="truncate">{p.name}</span>
                    </div>
                    <span className="text-[10px] text-[#80868b] shrink-0">
                      {p.role === "SUPER_ADMIN"
                        ? "Admin"
                        : p.assignedRegion
                        ? p.assignedRegion
                        : "Sales"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2.5 space-y-1">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onOpenSettings();
              }}
              className="w-full flex items-center px-2.5 py-2 rounded-lg text-xs text-[#3c4043] hover:bg-[#f1f3f4] font-medium transition-colors cursor-pointer"
            >
              <FontAwesomeIcon icon={faSliders} className="w-3.5 h-3.5 mr-2.5 text-[#5f6368]" />
              Manage Account, AI Keys & IAM
            </button>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                logout();
                window.location.href = "/login";
              }}
              className="w-full flex items-center px-2.5 py-2 rounded-lg text-xs text-[#d93025] hover:bg-[#fce8e6] font-medium transition-colors cursor-pointer"
            >
              <FontAwesomeIcon icon={faRightFromBracket} className="w-3.5 h-3.5 mr-2.5" />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
