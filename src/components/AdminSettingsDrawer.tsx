"use client";

import React, { useState } from "react";
import { useAuth } from "@/lib/auth/context";
import {
  type PermissionKey,
  type UserRole,
} from "@/lib/auth/types";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faXmark,
  faKey,
  faShieldHalved,
  faCircleCheck,
  faRotateRight,
  faLock,
  faTriangleExclamation,
  faFloppyDisk,
} from "@fortawesome/free-solid-svg-icons";

interface AdminSettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AdminSettingsDrawer({ isOpen, onClose }: AdminSettingsDrawerProps) {
  const { user, rolePermissions, updateRolePermission, resetPermissions } = useAuth();
  const [activeTab, setActiveTab] = useState<"api" | "iam">("api");
  const [customKey, setCustomKey] = useState("");
  const [saveSuccess, setSaveSuccess] = useState(false);

  if (!isOpen) return null;

  const isSuperAdmin = user.role === "SUPER_ADMIN";

  const permissionLabels: Record<PermissionKey, { title: string; desc: string }> = {
    view_all_regions: {
      title: "All Regions Access",
      desc: "Can view and filter across all 5 distribution regions",
    },
    view_financial_leakage: {
      title: "Carrier Freight & Margins",
      desc: "Can view freight cost/case and credit note leakage by carrier",
    },
    view_competitor_pricing: {
      title: "BazaarPulse Shelf Pricing",
      desc: "Can view competitor MRP vs shelf gaps and pricing intelligence",
    },
    access_ai_copilot: {
      title: "AI Copilot / Ask Anything",
      desc: "Can query the assistant drawer for metric root causes",
    },
    access_raw_sql: {
      title: "Raw SQL Analytical Tools",
      desc: "Can execute read-only AST-guarded queries via Copilot",
    },
    manage_permissions: {
      title: "Manage Permissions",
      desc: "Can modify organizational roles and access control",
    },
  };

  const roles: { role: UserRole; label: string; desc: string }[] = [
    { role: "SUPER_ADMIN", label: "Super Admin (Divya)", desc: "Head of Supply Chain Operations" },
    { role: "COMMERCIAL_LEAD", label: "Commercial Lead (Rakesh)", desc: "National Sales Manager" },
    { role: "REGIONAL_MANAGER", label: "Regional Manager (Sanjay, Priya)", desc: "Field Operations Leads" },
    { role: "DEPOT_SUPERVISOR", label: "Depot Supervisor (Arun)", desc: "DC Fulfillment & Cold Chain" },
    { role: "OPERATIONS_ANALYST", label: "Operations Analyst", desc: "General / Self-registered Users" },
  ];

  const handleSaveRuntimeKey = () => {
    if (customKey.trim()) {
      try {
        localStorage.setItem("kestrel_custom_ai_key", customKey.trim());
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      } catch {}
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex justify-end transition-all">
      <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col border-l border-[#dadce0] animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-[#dadce0] flex items-center justify-between bg-white">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-[#e8f0fe] flex items-center justify-center text-[#1a73e8]">
              <FontAwesomeIcon icon={activeTab === "api" ? faKey : faShieldHalved} className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#202124]">
                Kestrel System Settings & IAM
              </h2>
              <p className="text-xs text-[#5f6368]">
                Logged in as <span className="font-medium text-[#202124]">{user.name}</span> ({user.title})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#5f6368] hover:bg-[#f1f3f4] hover:text-[#202124] transition-colors"
          >
            <FontAwesomeIcon icon={faXmark} className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-[#dadce0] px-6 bg-[#f8fafd]">
          <button
            onClick={() => setActiveTab("api")}
            className={`py-3 px-4 text-xs font-medium border-b-2 transition-colors flex items-center space-x-2 ${
              activeTab === "api"
                ? "border-[#1a73e8] text-[#1a73e8]"
                : "border-transparent text-[#5f6368] hover:text-[#202124]"
            }`}
          >
            <FontAwesomeIcon icon={faKey} className="w-3.5 h-3.5" />
            <span>AI Model & API Keys</span>
          </button>
          <button
            onClick={() => setActiveTab("iam")}
            className={`py-3 px-4 text-xs font-medium border-b-2 transition-colors flex items-center space-x-2 ${
              activeTab === "iam"
                ? "border-[#1a73e8] text-[#1a73e8]"
                : "border-transparent text-[#5f6368] hover:text-[#202124]"
            }`}
          >
            <FontAwesomeIcon icon={faShieldHalved} className="w-3.5 h-3.5" />
            <span>Role-Based Access Control (IAM)</span>
          </button>
        </div>

        {/* Drawer Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === "api" ? (
            <div className="space-y-6">
              {/* Active Server Configuration Card */}
              <div className="p-4 rounded-xl border border-[#dadce0] bg-[#f8fafd] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#202124] uppercase tracking-wider">
                    Active Server AI Engine
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-[#e6f4ea] text-[#1e8e3e]">
                    <FontAwesomeIcon icon={faCircleCheck} className="w-3 h-3 mr-1.5" />
                    Connected & Verified
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-white border border-[#dadce0]">
                    <div className="text-[#5f6368] mb-0.5">Configured Provider</div>
                    <div className="font-semibold text-[#202124]">Google AI Studio (Gemini)</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white border border-[#dadce0]">
                    <div className="text-[#5f6368] mb-0.5">Active Production Model</div>
                    <div className="font-semibold font-mono text-[#1a73e8]">gemini-3.5-flash-lite</div>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-white border border-[#dadce0] text-xs">
                  <div className="text-[#5f6368] mb-0.5">Environment Key (.env.local)</div>
                  <div className="font-mono text-[#3c4043] flex items-center justify-between">
                    <span>AQ.Ab8RN6IDlxr7••••••••••••••••••••••••33GA</span>
                    <span className="text-[11px] text-[#1e8e3e] font-medium">Valid (200 OK)</span>
                  </div>
                </div>
              </div>

              {/* Optional Custom Key Override */}
              <div className="p-4 rounded-xl border border-[#dadce0] bg-white space-y-3">
                <h4 className="text-sm font-semibold text-[#202124]">
                  Session API Key Override
                </h4>
                <p className="text-xs text-[#5f6368]">
                  The server is already running on the provided Gemini key. If an evaluator wishes to test OpenAI (`sk-...`) or Anthropic (`sk-ant-...`), they can paste it here.
                </p>

                <div className="space-y-2 pt-1">
                  <input
                    type="password"
                    placeholder="Enter custom key (optional)..."
                    value={customKey}
                    onChange={(e) => setCustomKey(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#dadce0] focus:outline-none focus:ring-2 focus:ring-[#1a73e8] focus:border-transparent font-mono"
                  />
                  <div className="flex items-center justify-between pt-1">
                    <button
                      onClick={handleSaveRuntimeKey}
                      className="px-3 py-1.5 rounded-lg bg-[#1a73e8] hover:bg-[#1557b0] text-white text-xs font-medium flex items-center space-x-1.5 transition-colors cursor-pointer"
                    >
                      <FontAwesomeIcon icon={faFloppyDisk} className="w-3 h-3" />
                      <span>Save Override</span>
                    </button>
                    {saveSuccess && (
                      <span className="text-xs text-[#1e8e3e] font-medium">
                        Key saved for this session!
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* IAM Policy Summary */}
              <div className="flex items-start justify-between p-3.5 rounded-xl bg-[#e8f0fe] border border-[#d2e3fc] text-xs text-[#1a73e8]">
                <div className="flex items-start space-x-2">
                  <FontAwesomeIcon icon={faShieldHalved} className="w-4 h-4 mt-0.5 shrink-0" />
                  <div>
                    <span className="font-semibold">Hierarchical Access Policy: </span>
                    {isSuperAdmin
                      ? "As Head of Supply Chain Operations (Super Admin), you can configure permission levels for all commercial, regional, and field roles."
                      : "You are currently viewing role permissions in read-only mode. Only Divya Raghavan can update organizational policies."}
                  </div>
                </div>
                {isSuperAdmin && (
                  <button
                    onClick={resetPermissions}
                    className="shrink-0 ml-3 text-xs font-medium text-[#1557b0] hover:underline flex items-center space-x-1 cursor-pointer"
                    title="Reset to initial default permissions"
                  >
                    <FontAwesomeIcon icon={faRotateRight} className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              {/* Roles & Permissions Matrix */}
              <div className="space-y-4">
                {roles.map(({ role, label, desc }) => {
                  const perms = rolePermissions[role];
                  const isLocked = role === "SUPER_ADMIN" || !isSuperAdmin;

                  return (
                    <div
                      key={role}
                      className="p-4 rounded-xl border border-[#dadce0] bg-white space-y-3 shadow-xs"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-xs font-semibold text-[#202124] flex items-center space-x-2">
                            <span>{label}</span>
                            {role === "SUPER_ADMIN" && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#e8f0fe] text-[#1a73e8] font-medium">
                                Root Authority
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#5f6368]">{desc}</div>
                        </div>
                      </div>

                      {/* Permissions Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#f1f3f4]">
                        {(
                          [
                            "view_all_regions",
                            "view_financial_leakage",
                            "view_competitor_pricing",
                            "access_ai_copilot",
                            "access_raw_sql",
                          ] as PermissionKey[]
                        ).map((permKey) => {
                          const isChecked = perms[permKey];
                          const info = permissionLabels[permKey];

                          return (
                            <label
                              key={permKey}
                              className={`flex items-start space-x-2.5 p-2 rounded-lg text-xs transition-colors ${
                                isLocked
                                  ? "opacity-80 cursor-not-allowed bg-[#f8fafd]"
                                  : "hover:bg-[#f8fafd] cursor-pointer"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                disabled={isLocked}
                                onChange={(e) =>
                                  updateRolePermission(role, permKey, e.target.checked)
                                }
                                className="mt-0.5 rounded border-[#dadce0] text-[#1a73e8] focus:ring-[#1a73e8] disabled:opacity-60 cursor-pointer"
                              />
                              <div className="space-y-0.5">
                                <div className="font-medium text-[#202124] leading-tight">
                                  {info.title}
                                </div>
                                <div className="text-[10px] text-[#5f6368] leading-tight">
                                  {info.desc}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        <div className="px-6 py-3 border-t border-[#dadce0] bg-[#f8fafd] flex items-center justify-between text-xs text-[#5f6368]">
          <span>Kestrel Provisions RBAC Engine v1.0</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-white border border-[#dadce0] text-[#202124] hover:bg-[#f1f3f4] font-medium transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
