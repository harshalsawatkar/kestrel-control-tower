import "../config";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { LanguageModel } from "ai";

export type SupportedProvider = "openai" | "anthropic" | "google";

export interface RuntimeAiConfig {
  provider?: SupportedProvider;
  apiKey?: string;
  model?: string;
}

export interface ProviderStatus {
  configured: boolean;
  provider: SupportedProvider | null;
  defaultModel: string | null;
  source: "env" | "none";
}

const DEFAULT_MODELS: Record<SupportedProvider, string> = {
  openai: "gpt-4o",
  anthropic: "claude-sonnet-4-20250514",
  google: "gemini-3.5-flash-lite",
};

export function getServerAiStatus(): ProviderStatus {
  const customModel = process.env.KESTREL_AI_MODEL?.trim() || null;

  if (process.env.OPENAI_API_KEY?.trim()) {
    return {
      configured: true,
      provider: "openai",
      defaultModel: customModel || DEFAULT_MODELS.openai,
      source: "env",
    };
  }
  if (process.env.ANTHROPIC_API_KEY?.trim()) {
    return {
      configured: true,
      provider: "anthropic",
      defaultModel: customModel || DEFAULT_MODELS.anthropic,
      source: "env",
    };
  }
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim()) {
    return {
      configured: true,
      provider: "google",
      defaultModel: customModel || DEFAULT_MODELS.google,
      source: "env",
    };
  }

  return {
    configured: false,
    provider: null,
    defaultModel: null,
    source: "none",
  };
}

export function resolveLanguageModel(override?: RuntimeAiConfig): {
  model: LanguageModel;
  provider: SupportedProvider;
  modelId: string;
} {
  // 1. Check explicit runtime override from client Settings modal
  if (override?.apiKey?.trim()) {
    const key = override.apiKey.trim();
    const provider: SupportedProvider =
      override.provider ||
      (key.startsWith("sk-ant-")
        ? "anthropic"
        : (key.startsWith("AIza") || key.startsWith("AQ."))
        ? "google"
        : "openai");
    const modelId = override.model?.trim() || DEFAULT_MODELS[provider];

    if (provider === "anthropic") {
      const anthropic = createAnthropic({ apiKey: key });
      return { model: anthropic(modelId), provider, modelId };
    }
    if (provider === "google") {
      const google = createGoogleGenerativeAI({ apiKey: key });
      return { model: google(modelId), provider, modelId };
    }
    const openai = createOpenAI({ apiKey: key });
    return { model: openai(modelId), provider, modelId };
  }

  // 2. Fallback to environment variables
  const envModel = override?.model?.trim() || process.env.KESTREL_AI_MODEL?.trim();

  if (process.env.OPENAI_API_KEY?.trim()) {
    const modelId = envModel || DEFAULT_MODELS.openai;
    const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY.trim() });
    return { model: openai(modelId), provider: "openai", modelId };
  }

  if (process.env.ANTHROPIC_API_KEY?.trim()) {
    const modelId = envModel || DEFAULT_MODELS.anthropic;
    const anthropic = createAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY.trim() });
    return { model: anthropic(modelId), provider: "anthropic", modelId };
  }

  const geminiKey =
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    const modelId = envModel || DEFAULT_MODELS.google;
    const google = createGoogleGenerativeAI({ apiKey: geminiKey });
    return { model: google(modelId), provider: "google", modelId };
  }

  throw new Error(
    "No LLM API key configured. Set OPENAI_API_KEY, ANTHROPIC_API_KEY, or GEMINI_API_KEY in .env, or enter a key via the AI Settings button in the Control Tower header."
  );
}
