"use client";

import React, { useState, useEffect } from "react";
import { X, KeyRound, CheckCircle2, ShieldAlert } from "lucide-react";
import type { RuntimeAiConfig, SupportedProvider } from "@/lib/ai/model";

const STORAGE_KEY = "kestrel_runtime_ai_config";

export function loadStoredAiConfig(): RuntimeAiConfig | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as RuntimeAiConfig;
    if (!parsed.apiKey?.trim()) return undefined;
    return parsed;
  } catch {
    return undefined;
  }
}

export function saveStoredAiConfig(cfg: RuntimeAiConfig | null) {
  if (typeof window === "undefined") return;
  if (!cfg || !cfg.apiKey?.trim()) {
    window.localStorage.removeItem(STORAGE_KEY);
  } else {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  }
}

export function AiSettingsModal({
  open,
  onClose,
  serverConfigured,
  serverProvider,
  serverModel,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  serverConfigured: boolean;
  serverProvider: string | null;
  serverModel: string | null;
  onSaved: (cfg: RuntimeAiConfig | undefined) => void;
}) {
  const [provider, setProvider] = useState<SupportedProvider>("google");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");

  useEffect(() => {
    if (!open) return;
    const existing = loadStoredAiConfig();
    if (existing) {
      setProvider(existing.provider || "google");
      setApiKey(existing.apiKey || "");
      setModel(existing.model || "");
    }
  }, [open]);

  if (!open) return null;

  const placeholders: Record<SupportedProvider, { key: string; model: string }> = {
    google: { key: "AIzaSy...", model: "gemini-2.5-flash" },
    openai: { key: "sk-proj-...", model: "gpt-4o" },
    anthropic: { key: "sk-ant-...", model: "claude-sonnet-4-20250514" },
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-sky-400" />
            <h3 className="text-sm font-semibold text-white">AI Provider Configuration</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 space-y-3 text-xs">
          {serverConfigured ? (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                Server environment key detected (<strong>{serverProvider}</strong> ·{" "}
                <code>{serverModel}</code>). You only need to fill this form if you want to override it.
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-amber-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                No API key found in server <code>.env</code>. Paste a Gemini, OpenAI, or Anthropic key
                below to enable <strong>Ask-Anything</strong> and <strong>Executive Brief</strong> (stored
                only in browser localStorage).
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block font-medium text-slate-300">Provider</label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as SupportedProvider)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-sky-500 focus:outline-none"
            >
              <option value="google">Google Gemini (@ai-sdk/google)</option>
              <option value="openai">OpenAI (@ai-sdk/openai)</option>
              <option value="anthropic">Anthropic Claude (@ai-sdk/anthropic)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block font-medium text-slate-300">API Key</label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={placeholders[provider].key}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium text-slate-300">
              Model Override <span className="text-slate-500">(optional)</span>
            </label>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder={`Default: ${placeholders[provider].model}`}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={() => {
              saveStoredAiConfig(null);
              setApiKey("");
              setModel("");
              onSaved(undefined);
              onClose();
            }}
            className="rounded-lg px-3 py-1.5 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            Clear Override
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const cfg: RuntimeAiConfig | undefined = apiKey.trim()
                  ? { provider, apiKey: apiKey.trim(), model: model.trim() || undefined }
                  : undefined;
                saveStoredAiConfig(cfg || null);
                onSaved(cfg);
                onClose();
              }}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
            >
              Save Key
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
