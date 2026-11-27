"use client";

import React, { useState, useRef, useEffect } from "react";
import { useAuth } from "@/lib/auth/context";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faUser,
  faSliders,
  faRightFromBracket,
  faCircleCheck,
  faBuilding,
  faShieldHalved,
  faKey,
} from "@fortawesome/free-solid-svg-icons";

interface GoogleAccountMenuProps {
  onOpenSettings: () => void;
}

export function GoogleAccountMenu({ onOpenSettings }: GoogleAccountMenuProps) {
  const { user, allPersonas, switchPersona, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close on outside click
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

  return (
    <div className="relative" ref={menuRef}>
      {/* Google Profile Avatar Circle */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-center w-8 h-8 rounded-full text-white font-medium text-xs shadow-sm hover:ring-2 hover:ring-offset-2 hover:ring-[#1a73e8] transition-all cursor-pointer select-none"
        style={{ backgroundColor: user.avatarBgColor }}
        title={`${user.name} (${user.role})`}
        aria-label="Google Account menu"
      >
        {user.avatarInitials}
      </button>

      {/* Google Account Dropdown Card */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-[#dadce0] p-4 z-50 animate-in fade-in zoom-in-95 duration-150">
          {/* Header Profile Info */}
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

          {/* Connected Organization & AI Engine */}
          <div className="py-2.5 px-2 border-b border-[#e8eaed] space-y-1 text-xs">
            <div className="flex items-center text-[#5f6368]">
              <FontAwesomeIcon icon={faBuilding} className="w-3.5 h-3.5 mr-2 text-[#80868b]" />
              <span className="truncate">Kestrel Provisions Pvt Ltd</span>
            </div>
            <div className="flex items-center text-[#1e8e3e] font-medium">
              <FontAwesomeIcon icon={faCircleCheck} className="w-3.5 h-3.5 mr-2 text-[#1e8e3e]" />
              <span>Gemini 3.5 AI Active (Server)</span>
            </div>
          </div>

          {/* Quick Persona Switcher for Evaluators */}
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
                    onClick={() => {
                      switchPersona(p.id);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors text-left ${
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

          {/* Actions */}
          <div className="pt-2.5 space-y-1">
            <button
              onClick={() => {
                setIsOpen(false);
                onOpenSettings();
              }}
              className="w-full flex items-center px-2.5 py-2 rounded-lg text-xs text-[#3c4043] hover:bg-[#f1f3f4] font-medium transition-colors"
            >
              <FontAwesomeIcon icon={faSliders} className="w-3.5 h-3.5 mr-2.5 text-[#5f6368]" />
              Manage Account & IAM Permissions
            </button>

            <button
              onClick={() => {
                setIsOpen(false);
                logout();
                window.location.href = "/login";
              }}
              className="w-full flex items-center px-2.5 py-2 rounded-lg text-xs text-[#d93025] hover:bg-[#fce8e6] font-medium transition-colors"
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
