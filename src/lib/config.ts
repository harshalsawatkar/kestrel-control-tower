import path from "node:path";
import fs from "node:fs";

export function loadEnvFile() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf-8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, "");
    if (val && !process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

export const CONFIG = {
  get kestrelDbPath(): string {
    const envPath = process.env.KESTREL_DB_PATH;
    if (envPath) return path.resolve(process.cwd(), envPath);
    const localDb = path.resolve(process.cwd(), "data/kestrel_ops.db");
    if (fs.existsSync(localDb)) return localDb;
    return path.resolve(process.cwd(), "../data/kestrel_ops.db");
  },
  get cacheDir(): string {
    return path.resolve(process.cwd(), ".cache");
  },
  get martDbPath(): string {
    return path.resolve(this.cacheDir, "kestrel_mart.duckdb");
  },
  get partnerCheckpointPath(): string {
    return path.resolve(this.cacheDir, "partner_invoices_checkpoint.json");
  },
  get partnerApiUrl(): string {
    return (process.env.PARTNER_API_URL || "http://localhost:8088").replace(/\/$/, "");
  },
  get partnerApiKey(): string {
    return process.env.PARTNER_API_KEY || "kp_live_7f3a9c21";
  },
  get bazaarpulseUrl(): string {
    return (process.env.BAZAARPULSE_URL || "http://localhost:8080").replace(/\/$/, "");
  },
  /** Dataset snapshot anchor date (30 June 2026 — end of Q1 FY27) */
  anchorDate: "2026-06-30",
};
