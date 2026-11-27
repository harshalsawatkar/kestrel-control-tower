import fs from "node:fs";
import path from "node:path";
import { spawn, type ChildProcess } from "node:child_process";
import { CONFIG } from "../src/lib/config";
import { getExternalBundlePath, getMart, queryMart, type ExternalBundle } from "../src/lib/db";
import { ingestPartnerApi } from "../src/lib/ingest/partner-api";
import { scrapeBazaarPulse, type ProductMasterRow } from "../src/lib/ingest/bazaarpulse";

const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

async function isReachable(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

async function ensureLocalExternalServers(): Promise<ChildProcess[]> {
  const spawned: ChildProcess[] = [];
  const packRoot = path.resolve(process.cwd(), "..");
  const pythonCmd = process.platform === "win32" ? "python" : "python3";

  // 1. Partner API (:8088)
  if (!(await isReachable(`${CONFIG.partnerApiUrl}/v1/health`))) {
    const serverPy = path.resolve(packRoot, "partner_api", "server.py");
    if (fs.existsSync(serverPy)) {
      console.log("[ingest] Partner API not running on :8088 — spawning ../partner_api/server.py...");
      const proc = spawn(pythonCmd, [serverPy], {
        cwd: packRoot,
        stdio: "ignore",
      });
      spawned.push(proc);
      for (let i = 0; i < 20; i++) {
        await sleep(400);
        if (await isReachable(`${CONFIG.partnerApiUrl}/v1/health`)) break;
      }
    }
  }

  // 2. BazaarPulse static site (:8080)
  if (!(await isReachable(`${CONFIG.bazaarpulseUrl}/index.html`))) {
    const siteDir = path.resolve(packRoot, "bazaarpulse_site");
    if (fs.existsSync(siteDir)) {
      console.log("[ingest] BazaarPulse site not running on :8080 — spawning python http.server 8080...");
      const proc = spawn(pythonCmd, ["-m", "http.server", "8080"], {
        cwd: siteDir,
        stdio: "ignore",
      });
      spawned.push(proc);
      for (let i = 0; i < 15; i++) {
        await sleep(300);
        if (await isReachable(`${CONFIG.bazaarpulseUrl}/index.html`)) break;
      }
    }
  }

  return spawned;
}

async function main() {
  const forceFresh = process.argv.includes("--force") || process.argv.includes("--refresh");
  const bundlePath = getExternalBundlePath();

  if (!forceFresh && fs.existsSync(bundlePath)) {
    console.log(`[ingest] Cached bundle already exists at ${bundlePath}. Pass --refresh to re-pull.`);
    return;
  }

  fs.mkdirSync(CONFIG.cacheDir, { recursive: true });
  const spawned = await ensureLocalExternalServers();

  try {
    console.log("[ingest] Attaching Kestrel SQLite DB to read product master...");
    await getMart();
    const products = await queryMart<ProductMasterRow>(
      `SELECT product_id, sku_code, product_name, brand, category, pack_size_value, pack_size_uom, mrp_inr FROM v_products`
    );
    console.log(`[ingest] Loaded ${products.length} Kestrel SKUs. Running Partner API & BazaarPulse ingestion in parallel...`);

    const [partnerResult, bpResult] = await Promise.all([
      ingestPartnerApi({
        forceFresh,
        onProgress: (m) => console.log(`  ${m}`),
      }),
      scrapeBazaarPulse(products, {
        onProgress: (m) => console.log(`  ${m}`),
      }),
    ]);

    const bundle: ExternalBundle = {
      ingestedAt: new Date().toISOString(),
      partnerStats: partnerResult.stats,
      bazaarpulseStats: bpResult.stats,
      carriers: partnerResult.carriers,
      fuelSurcharges: partnerResult.fuelSurcharges,
      invoices: partnerResult.invoices,
      listings: bpResult.listings,
    };

    fs.writeFileSync(bundlePath, JSON.stringify(bundle));
    console.log("\n=== INGESTION COMPLETE ===");
    console.log(
      `Partner API: ${partnerResult.stats.invoicesCount.toLocaleString()} invoices, ${partnerResult.stats.carriersCount} carriers, ${partnerResult.stats.fuelMonthsCount} fuel months (${partnerResult.stats.retries429} x 429 retries, ${partnerResult.stats.retries503} x 503 retries) in ${(partnerResult.stats.durationMs / 1000).toFixed(1)}s`
    );
    console.log(
      `BazaarPulse: ${bpResult.stats.uniqueListings.toLocaleString()} unique listings across ${bpResult.stats.pagesCrawled} pages (${bpResult.stats.duplicateCardsSkipped} dup cards skipped, ${bpResult.stats.matchedSkusCount}/${bpResult.stats.uniqueListings} SKUs matched, 404 detail IDs: [${bpResult.stats.brokenDetailPagesFound.join(", ")}]) in ${(bpResult.stats.durationMs / 1000).toFixed(1)}s`
    );
    console.log(`Saved bundle to ${bundlePath}`);
  } finally {
    for (const proc of spawned) {
      proc.kill();
    }
  }
}

main().catch((err) => {
  console.error("[ingest] FAILED:", err);
  process.exit(1);
});
