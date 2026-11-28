"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth/context";
import type { PermissionKey, UserRole } from "@/lib/auth/types";
import type { ProviderStatus, RuntimeAiConfig, SupportedProvider } from "@/lib/ai/model";
import { saveStoredAiConfig } from "@/lib/ai/storage";
import { SlideOverDrawer, StatusBadge, AlertBanner } from "@/components/ui";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faKey,
  faShieldHalved,
  faRotateRight,
  faFloppyDisk,
  faTrashCan,
} from "@fortawesome/free-solid-svg-icons";

export interface AdminIamDrawerProps {
  open: boolean;
  onClose: () => void;
  aiStatus?: ProviderStatus;
  aiConfig?: RuntimeAiConfig;
  onAiConfigChange: (cfg: RuntimeAiConfig | undefined) => void;
}

const PERMISSION_LABELS: Record<PermissionKey, { title: string; desc: string }> = {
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

const ROLE_DESCRIPTORS: { role: UserRole; label: string; desc: string }[] = [
  { role: "SUPER_ADMIN", label: "Super Admin (Divya)", desc: "Head of Supply Chain Operations" },
  { role: "COMMERCIAL_LEAD", label: "Commercial Lead (Rakesh)", desc: "National Sales Manager" },
  {
    role: "REGIONAL_MANAGER",
    label: "Regional Manager (Sanjay, Priya)",
    desc: "Field Operations Leads",
  },
  { role: "DEPOT_SUPERVISOR", label: "Depot Supervisor (Arun)", desc: "DC Fulfillment & Cold Chain" },
  { role: "OPERATIONS_ANALYST", label: "Operations Analyst", desc: "General / Self-registered Users" },
];

export function AdminIamDrawer({
  open,
  onClose,
  aiStatus,
  aiConfig,
  onAiConfigChange,
}: AdminIamDrawerProps) {
  const { user, rolePermissions, updateRolePermission, resetPermissions } = useAuth();
  const [activeTab, setActiveTab] = useState<"api" | "iam">("api");
  const [provider, setProvider] = useState<SupportedProvider>("google");
  const [customKey, setCustomKey] = useState("");
  const [customModel, setCustomModel] = useState("");
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (!open) return;
    setProvider(aiConfig?.provider || aiStatus?.provider || "google");
    setCustomKey(aiConfig?.apiKey || "");
    setCustomModel(aiConfig?.model || "");
  }, [open, aiConfig, aiStatus]);

  const isSuperAdmin = user.role === "SUPER_ADMIN";
  const serverConnected = Boolean(aiStatus?.configured);

  const handleSaveRuntimeKey = () => {
    const nextCfg: RuntimeAiConfig | undefined = customKey.trim()
      ? {
          provider,
          apiKey: customKey.trim(),
          model: customModel.trim() || undefined,
        }
      : undefined;
    saveStoredAiConfig(nextCfg || null);
    onAiConfigChange(nextCfg);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  const handleClearOverride = () => {
    setCustomKey("");
    setCustomModel("");
    saveStoredAiConfig(null);
    onAiConfigChange(undefined);
  };

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      icon={activeTab === "api" ? faKey : faShieldHalved}
      iconTone="blue"
      title="Kestrel System Settings & IAM"
      subtitle={`Logged in as ${user.name} (${user.title})`}
      subHeader={
        <div className="flex border-b border-[#dadce0] px-6 bg-[#f8fafd]">
          <button
            type="button"
            onClick={() => setActiveTab("api")}
            className={`py-3 px-4 text-xs font-medium border-b-2 transition-colors flex items-center space-x-2 cursor-pointer ${
              activeTab === "api"
                ? "border-[#1a73e8] text-[#1a73e8]"
                : "border-transparent text-[#5f6368] hover:text-[#202124]"
            }`}
          >
            <FontAwesomeIcon icon={faKey} className="w-3.5 h-3.5" />
            <span>AI Model & API Keys</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("iam")}
            className={`py-3 px-4 text-xs font-medium border-b-2 transition-colors flex items-center space-x-2 cursor-pointer ${
              activeTab === "iam"
                ? "border-[#1a73e8] text-[#1a73e8]"
                : "border-transparent text-[#5f6368] hover:text-[#202124]"
            }`}
          >
            <FontAwesomeIcon icon={faShieldHalved} className="w-3.5 h-3.5" />
            <span>Role-Based Access Control (IAM)</span>
          </button>
        </div>
      }
      bodyClassName="flex-1 overflow-y-auto p-6 space-y-6 bg-white"
      footer={
        <div className="flex items-center justify-between text-xs text-[#5f6368]">
          <span>Kestrel Provisions RBAC & AI Engine</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-white border border-[#dadce0] text-[#202124] hover:bg-[#f1f3f4] font-medium transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      }
    >
      {activeTab === "api" ? (
        <div className="space-y-6">
          {/* Server Environment Status */}
          <div className="p-4 rounded-xl border border-[#dadce0] bg-[#f8fafd] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#202124] uppercase tracking-wider">
                Server Environment AI Status
              </span>
              <StatusBadge
                label={serverConnected ? "Environment Key Active" : "No .env Key"}
                tone={serverConnected ? "success" : "warning"}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
              <div className="p-2.5 rounded-lg bg-white border border-[#dadce0]">
                <div className="text-[#5f6368] mb-0.5">Server Provider</div>
                <div className="font-semibold text-[#202124] capitalize">
                  {aiStatus?.provider || "Not set"}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-[#dadce0]">
                <div className="text-[#5f6368] mb-0.5">Default Model</div>
                <div className="font-semibold font-mono text-[#1a73e8]">
                  {aiStatus?.defaultModel || "—"}
                </div>
              </div>
            </div>
          </div>

          {/* Browser Session Override */}
          <div className="p-4 rounded-xl border border-[#dadce0] bg-white space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-[#202124]">Browser Session Key Override</h4>
              {aiConfig?.apiKey && <StatusBadge label="Session Override Active" tone="info" />}
            </div>
            <p className="text-xs text-[#5f6368]">
              Paste a Google Gemini, OpenAI, or Anthropic API key here to run Ask-Anything Copilot
              and the 60s Morning Brief without editing `.env` (stored only in browser
              `localStorage`).
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <div>
                <label className="block text-[11px] font-medium text-[#5f6368] mb-1">
                  Provider
                </label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value as SupportedProvider)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#dadce0] bg-white text-[#202124] focus:outline-none focus:ring-2 focus:ring-[#1a73e8]"
                >
                  <option value="google">Google Gemini</option>
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic Claude</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#5f6368] mb-1">
                  Model Override (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. gemini-2.5-flash, gpt-4o"
                  value={customModel}
                  onChange={(e) => setCustomModel(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#dadce0] focus:outline-none focus:ring-2 focus:ring-[#1a73e8] font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#5f6368] mb-1">API Key</label>
              <input
                type="password"
                placeholder="AIza... / sk-... / sk-ant-..."
                value={customKey}
                onChange={(e) => setCustomKey(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#dadce0] focus:outline-none focus:ring-2 focus:ring-[#1a73e8] font-mono"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveRuntimeKey}
                  className="px-3 py-1.5 rounded-lg bg-[#1a73e8] hover:bg-[#1557b0] text-white text-xs font-medium flex items-center space-x-1.5 transition-colors cursor-pointer"
                >
                  <FontAwesomeIcon icon={faFloppyDisk} className="w-3 h-3" />
                  <span>Save Key</span>
                </button>
                {aiConfig?.apiKey && (
                  <button
                    type="button"
                    onClick={handleClearOverride}
                    className="px-3 py-1.5 rounded-lg border border-[#dadce0] text-[#5f6368] hover:bg-[#f1f3f4] text-xs font-medium flex items-center space-x-1.5 transition-colors cursor-pointer"
                  >
                    <FontAwesomeIcon icon={faTrashCan} className="w-3 h-3" />
                    <span>Clear Override</span>
                  </button>
                )}
              </div>
              {saveSuccess && (
                <span className="text-xs text-[#1e8e3e] font-medium">Saved for this browser!</span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <AlertBanner
            tone="info"
            icon={faShieldHalved}
            title="Hierarchical Access Policy:"
            action={
              isSuperAdmin ? (
                <button
                  type="button"
                  onClick={resetPermissions}
                  className="text-xs font-medium text-[#1557b0] hover:underline flex items-center space-x-1 cursor-pointer"
                >
                  <FontAwesomeIcon icon={faRotateRight} className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              ) : undefined
            }
          >
            {isSuperAdmin
              ? "As Head of Supply Chain Operations (Super Admin), you can configure permission levels for all commercial, regional, and field roles."
              : "Viewing role permissions in read-only mode. Only Divya Raghavan (Super Admin) can modify organizational policies."}
          </AlertBanner>

          <div className="space-y-4">
            {ROLE_DESCRIPTORS.map(({ role, label, desc }) => {
              const perms = rolePermissions[role];
              const isLocked = role === "SUPER_ADMIN" || !isSuperAdmin;

              return (
                <div
                  key={role}
                  className="p-4 rounded-xl border border-[#dadce0] bg-white space-y-3 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-[#202124] flex items-center space-x-2">
                        <span>{label}</span>
                        {role === "SUPER_ADMIN" && (
                          <StatusBadge label="Root Authority" tone="info" />
                        )}
                      </div>
                      <div className="text-[11px] text-[#5f6368]">{desc}</div>
                    </div>
                  </div>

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
                      const info = PERMISSION_LABELS[permKey];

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
    </SlideOverDrawer>
  );
}
