import fs from "node:fs";
import path from "node:path";
import { execSync, spawn } from "node:child_process";
import { getExternalBundlePath } from "../src/lib/db";

async function main() {
  const bundlePath = getExternalBundlePath();
  if (!fs.existsSync(bundlePath)) {
    console.log("[tower] First-time cold start detected — running Partner API & BazaarPulse ingestion...");
    execSync("npx tsx scripts/ingest.ts", { stdio: "inherit" });
  } else {
    console.log("[tower] External data bundle cached. Use `npm run ingest -- --refresh` to re-pull.");
  }

  const buildIdPath = path.resolve(process.cwd(), ".next", "BUILD_ID");
  if (!fs.existsSync(buildIdPath)) {
    console.log("[tower] Building production Next.js Control Tower...");
    execSync("npx next build", { stdio: "inherit" });
  }

  console.log("\n[tower] Starting Kestrel Supply Chain Control Tower on http://localhost:3000 ...");
  const server = spawn("npx", ["next", "start", "--port", "3000"], {
    stdio: "inherit",
    shell: true,
  });

  server.on("exit", (code) => process.exit(code ?? 0));
}

main().catch((err) => {
  console.error("[tower] Startup failed:", err);
  process.exit(1);
});
