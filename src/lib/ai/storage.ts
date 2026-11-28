import type { RuntimeAiConfig } from "./model";

const AI_CONFIG_STORAGE_KEY = "kestrel_runtime_ai_config_v2";

export function loadStoredAiConfig(): RuntimeAiConfig | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(AI_CONFIG_STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as RuntimeAiConfig;
    if (!parsed.apiKey?.trim()) return undefined;
    return parsed;
  } catch {
    return undefined;
  }
}

export function saveStoredAiConfig(cfg: RuntimeAiConfig | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!cfg || !cfg.apiKey?.trim()) {
      window.localStorage.removeItem(AI_CONFIG_STORAGE_KEY);
    } else {
      window.localStorage.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify(cfg));
    }
  } catch {
    // Ignore storage quota / private mode errors
  }
}
