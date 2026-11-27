import fs from "node:fs";
import path from "node:path";
import { CONFIG } from "../config";
import type { FuelSurchargeRecord, PartnerCarrier, PartnerInvoice } from "../types";

const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

export interface PartnerIngestStats {
  carriersCount: number;
  invoicesCount: number;
  fuelMonthsCount: number;
  pagesFetched: number;
  retries429: number;
  retries503: number;
  resumedFromCheckpoint: boolean;
  durationMs: number;
}

export interface PartnerIngestResult {
  carriers: PartnerCarrier[];
  invoices: PartnerInvoice[];
  fuelSurcharges: FuelSurchargeRecord[];
  stats: PartnerIngestStats;
}

function utcToIstIso(utcIso: string): string {
  const d = new Date(utcIso);
  if (Number.isNaN(d.getTime())) return utcIso;
  // IST is UTC + 05:30
  const istMs = d.getTime() + (5 * 60 + 30) * 60 * 1000;
  return new Date(istMs).toISOString().replace("Z", "+05:30");
}

interface CheckpointFile {
  nextCursor: string | null;
  pagesFetched: number;
  retries429: number;
  retries503: number;
  invoices: PartnerInvoice[];
}

export async function fetchWithResilience(
  url: string,
  apiKey: string,
  counters: { retries429: number; retries503: number },
  maxAttempts = 12
): Promise<unknown> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let resp: Response;
    try {
      resp = await fetch(url, {
        headers: {
          "X-API-Key": apiKey,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      if (attempt === maxAttempts) throw err;
      await sleep(Math.min(4000, 300 * 2 ** (attempt - 1)));
      continue;
    }

    if (resp.status === 200) {
      return await resp.json();
    }

    if (resp.status === 429) {
      counters.retries429 += 1;
      const retryHeader = resp.headers.get("Retry-After");
      const retrySec = retryHeader ? Number.parseFloat(retryHeader) : 1.5;
      const waitMs = (Number.isFinite(retrySec) ? retrySec * 1000 : 1500) + Math.floor(Math.random() * 120);
      if (attempt === maxAttempts) {
        throw new Error(`Partner API exceeded max 429 retries at ${url}`);
      }
      await sleep(waitMs);
      continue;
    }

    if (resp.status === 503 || resp.status >= 500) {
      counters.retries503 += 1;
      if (attempt === maxAttempts) {
        throw new Error(`Partner API exceeded max 5xx retries (${resp.status}) at ${url}`);
      }
      const backoffMs = Math.min(4000, 350 * 2 ** (attempt - 1)) + Math.floor(Math.random() * 150);
      await sleep(backoffMs);
      continue;
    }

    const body = await resp.text().catch(() => "");
    throw new Error(`Partner API fatal HTTP ${resp.status} on ${url}: ${body}`);
  }
  throw new Error(`Unreachable retry exit for ${url}`);
}

const MONTHS_18M = [
  "2025-01", "2025-02", "2025-03", "2025-04", "2025-05", "2025-06",
  "2025-07", "2025-08", "2025-09", "2025-10", "2025-11", "2025-12",
  "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06",
];

export async function ingestPartnerApi(options?: {
  baseUrl?: string;
  apiKey?: string;
  forceFresh?: boolean;
  onProgress?: (msg: string) => void;
}): Promise<PartnerIngestResult> {
  const startMs = Date.now();
  const baseUrl = options?.baseUrl || CONFIG.partnerApiUrl;
  const apiKey = options?.apiKey || CONFIG.partnerApiKey;
  const log = options?.onProgress || (() => {});

  fs.mkdirSync(CONFIG.cacheDir, { recursive: true });
  const ckptPath = CONFIG.partnerCheckpointPath;

  const counters = { retries429: 0, retries503: 0 };

  // 1. Health check
  await fetchWithResilience(`${baseUrl}/v1/health`, apiKey, counters);

  // 2. Carriers
  const carriersRes = (await fetchWithResilience(`${baseUrl}/v1/carriers`, apiKey, counters)) as {
    data: PartnerCarrier[];
  };
  const carriers = carriersRes.data || [];

  // 3. Monthly fuel surcharge index (18 months)
  const fuelSurcharges: FuelSurchargeRecord[] = [];
  for (const m of MONTHS_18M) {
    const fsRec = (await fetchWithResilience(
      `${baseUrl}/v1/fuel_surcharge?month=${m}`,
      apiKey,
      counters
    )) as FuelSurchargeRecord;
    fuelSurcharges.push(fsRec);
  }

  // 4. Cursor-paginated walk of /v1/freight_invoices (~41,500 rows, 200/page)
  let cursor: string | null = null;
  let pagesFetched = 0;
  let invoices: PartnerInvoice[] = [];
  let resumedFromCheckpoint = false;

  if (!options?.forceFresh && fs.existsSync(ckptPath)) {
    try {
      const ckpt = JSON.parse(fs.readFileSync(ckptPath, "utf-8")) as CheckpointFile;
      if (Array.isArray(ckpt.invoices) && ckpt.invoices.length > 0 && ckpt.nextCursor) {
        cursor = ckpt.nextCursor;
        pagesFetched = ckpt.pagesFetched;
        counters.retries429 += ckpt.retries429 || 0;
        counters.retries503 += ckpt.retries503 || 0;
        invoices = ckpt.invoices;
        resumedFromCheckpoint = true;
        log(`Resuming Partner API walk from cursor=${cursor} (${invoices.length} invoices cached)...`);
      }
    } catch {
      // Corrupted checkpoint — start cleanly
    }
  }

  const seenIds = new Set(invoices.map((inv) => inv.invoice_id));

  while (true) {
    const qs = cursor ? `?limit=200&cursor=${encodeURIComponent(cursor)}` : `?limit=200`;
    const page = (await fetchWithResilience(
      `${baseUrl}/v1/freight_invoices${qs}`,
      apiKey,
      counters
    )) as {
      data: Array<{
        invoice_id: string;
        carrier_id: string;
        carrier_name: string;
        warehouse_code: string;
        route_code: string;
        invoice_date: string;
        service_date: string;
        amount: number;
        currency: string;
        fuel_surcharge_pct: number;
        detention_charge: number;
        distance_km: number;
        weight_kg: number;
        temperature_controlled: boolean;
        status: string;
        created_at_utc: string;
      }>;
      next_cursor: string | null;
    };

    pagesFetched += 1;
    for (const raw of page.data || []) {
      if (seenIds.has(raw.invoice_id)) continue;
      seenIds.add(raw.invoice_id);
      // Partner API returns `amount` and `detention_charge` in PAISE!
      const amountInr = Math.round(raw.amount) / 100;
      const detentionInr = Math.round(raw.detention_charge || 0) / 100;
      invoices.push({
        invoice_id: raw.invoice_id,
        carrier_id: raw.carrier_id,
        carrier_name: raw.carrier_name,
        warehouse_code: raw.warehouse_code,
        route_code: raw.route_code,
        invoice_date: raw.invoice_date,
        service_date: raw.service_date,
        amount_paise: raw.amount,
        amount_inr: amountInr,
        detention_paise: raw.detention_charge || 0,
        detention_inr: detentionInr,
        total_billed_inr: Math.round(raw.amount + (raw.detention_charge || 0)) / 100,
        currency: raw.currency || "INR",
        fuel_surcharge_pct: raw.fuel_surcharge_pct,
        distance_km: raw.distance_km,
        weight_kg: raw.weight_kg,
        temperature_controlled: Boolean(raw.temperature_controlled),
        status: raw.status,
        created_at_utc: raw.created_at_utc,
        created_at_ist: utcToIstIso(raw.created_at_utc),
      });
    }

    cursor = page.next_cursor;
    if (pagesFetched % 20 === 0 || !cursor) {
      log(
        `Partner API: page ${pagesFetched} | ${invoices.length.toLocaleString()} invoices | 429 retries=${counters.retries429}, 503 retries=${counters.retries503}`
      );
      if (cursor) {
        const ckptData: CheckpointFile = {
          nextCursor: cursor,
          pagesFetched,
          retries429: counters.retries429,
          retries503: counters.retries503,
          invoices,
        };
        fs.writeFileSync(ckptPath, JSON.stringify(ckptData));
      }
    }

    if (!cursor || (page.data && page.data.length === 0)) {
      break;
    }
  }

  // Remove temporary checkpoint once complete
  if (fs.existsSync(ckptPath)) {
    fs.unlinkSync(ckptPath);
  }

  return {
    carriers,
    invoices,
    fuelSurcharges,
    stats: {
      carriersCount: carriers.length,
      invoicesCount: invoices.length,
      fuelMonthsCount: fuelSurcharges.length,
      pagesFetched,
      retries429: counters.retries429,
      retries503: counters.retries503,
      resumedFromCheckpoint,
      durationMs: Date.now() - startMs,
    },
  };
}
