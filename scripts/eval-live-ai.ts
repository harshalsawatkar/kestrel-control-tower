import { generateText, stepCountIs } from "ai";
import { resolveLanguageModel } from "../src/lib/ai/model";
import { createControlTowerTools } from "../src/lib/ai/tools";
import { buildSystemPrompt } from "../src/lib/ai/prompt";

const EVAL_PROMPTS = [
  "Why did fill rate drop in the West last week?",
  "Which five outlets had the lowest case fill rate last month, excluding closed and test outlets?",
  "For our top twenty SKUs by value, how does our MRP compare with the lowest observed competitor price in Mumbai?",
  "Which routes are more than two hours late on more than one delivery in ten?",
];

async function main() {
  const { model, provider, modelId } = resolveLanguageModel();
  console.log(`Running live AI eval suite with provider=${provider} model=${modelId}...\n`);

  const tools = createControlTowerTools();
  const system = buildSystemPrompt({ period: "Q1_FY27", region: "ALL", unit: "CASE" });

  for (const prompt of EVAL_PROMPTS) {
    const t0 = Date.now();
    console.log(`\n========================================\nPROMPT: ${prompt}\n----------------------------------------`);
    const res = await generateText({
      model,
      system,
      prompt,
      tools,
      stopWhen: stepCountIs(6),
      temperature: 0.1,
    });
    console.log(`Steps: ${res.steps.length} | Latency: ${Date.now() - t0}ms`);
    console.log(res.text);
  }
}

main().catch((err) => {
  console.error("Live eval error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
