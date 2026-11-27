import { convertToModelMessages, stepCountIs, streamText, type UIMessage } from "ai";
import { resolveLanguageModel, type RuntimeAiConfig } from "@/lib/ai/model";
import { createControlTowerTools } from "@/lib/ai/tools";
import { buildSystemPrompt } from "@/lib/ai/prompt";
import type { GlobalFilters } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      messages: UIMessage[];
      filters?: Partial<GlobalFilters>;
      aiConfig?: RuntimeAiConfig;
    };

    const { model } = resolveLanguageModel(body.aiConfig);
    const tools = createControlTowerTools();
    const system = buildSystemPrompt(body.filters);
    const modelMessages = await convertToModelMessages(body.messages);

    const result = streamText({
      model,
      system,
      messages: modelMessages,
      tools,
      stopWhen: stepCountIs(6),
      temperature: 0.1,
    });

    return result.toUIMessageStreamResponse({
      onError: (err) => {
        if (err instanceof Error) return err.message;
        return "An error occurred while running the Control Tower AI agent.";
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to initialize AI stream";
    return new Response(JSON.stringify({ error: message }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
}
