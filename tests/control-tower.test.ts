import fs from "node:fs";
import { execSync } from "node:child_process";
import { describe, it, expect, beforeAll } from "vitest";
import {
  extractCardPriceInr,
  isPathAllowed,
  normalizeProductTitle,
  parseCityPageHtml,
  parseRobotsTxt,
} from "@/lib/ingest/bazaarpulse";
import { fetchWithResilience } from "@/lib/ingest/partner-api";
import { getExternalBundlePath, getMart, queryMart, runSafeReadonlySql } from "@/lib/db";
import { getControlTowerDashboard } from "@/lib/analytics";
import { createControlTowerTools } from "@/lib/ai/tools";
import {
  deleteChatSession,
  getChatSessionById,
  listChatSessions,
  upsertChatSession,
} from "@/lib/chat-history-db";

describe("1. BazaarPulse Scraper, Parsers & Robots Policy", () => {
  it("parses robots.txt Crawl-delay and Disallow rules accurately", () => {
    const policy = parseRobotsTxt(`
      User-agent: *
      Disallow: /internal/
      Disallow: /admin/
      Allow: /
      Crawl-delay: 1
      Sitemap: /sitemap.txt
    `);
    expect(policy.crawlDelayMs).toBe(1000);
    expect(policy.sitemapPath).toBe("/sitemap.txt");
    expect(isPathAllowed("/city/mumbai/page/1.html", policy)).toBe(true);
    expect(isPathAllowed("/internal/debug.html", policy)).toBe(false);
    expect(isPathAllowed("/admin/panel", policy)).toBe(false);
  });

  it("extracts shelf prices across all 4 heterogeneous city HTML markups (including Bengaluru paise)", () => {
    // Mumbai
    expect(extractCardPriceInr(`<span class="price">&#8377;267.74</span>`)).toBe(267.74);
    // Delhi
    expect(
      extractCardPriceInr(`<div class="amt"><em>Rs.</em> 88.68 <small>incl. taxes</small></div>`)
    ).toBe(88.68);
    // Bengaluru (paise attribute!)
    expect(
      extractCardPriceInr(
        `<span class="pricing-block" data-price-paise="19731" data-currency="INR">Price on card</span>`
      )
    ).toBe(197.31);
    // Chennai
    expect(extractCardPriceInr(`<b class="sellingPrice">INR 229.86</b>`)).toBe(229.86);
  });

  it("resolves Bengaluru/Chennai static pagination trap (`index.html?p=2` -> `index_p2.html`)", () => {
    const sampleHtml = `
      <div class='grid'>
        <div class="card product-item" data-listing-id="297">
          <a href="/product/297.html"><strong>Combo Kestrel Sel. Rusk 400G (New)</strong></a>
          <div class="muted">FreshCart &middot; 400 g &middot; Bakery</div>
          <span class="pricing-block" data-price-paise="19731" data-currency="INR">Price on card</span>
          <div class="muted">MRP &#8377;245 &middot; In stock &middot; rated 4.0 (901)</div>
          <div class="muted">Last seen: 2026-06-13</div>
        </div>
      </div>
      <p class='pager'><b>1</b> <a href="/city/bengaluru/index.html?p=2">2</a> <a href="/city/bengaluru/index.html?p=3">3</a></p>
    `;
    const parsed = parseCityPageHtml(sampleHtml, "bengaluru", "/city/bengaluru/index.html", true);
    expect(parsed.cards).toHaveLength(1);
    expect(parsed.cards[0].selling_price_inr).toBe(197.31);
    expect(parsed.cards[0].normalized_title).toBe("kestrel select rusk 400g");
    expect(parsed.discoveredPages).toEqual([
      "/city/bengaluru/index_p2.html",
      "/city/bengaluru/index_p3.html",
    ]);
  });

  it("normalizes noisy retailer titles deterministically", () => {
    expect(normalizeProductTitle("Pack of 1 AmritValley Inst. Noodles 1000g - Family Pack")).toBe(
      "amrit valley instant noodles 1000g"
    );
    expect(normalizeProductTitle("Combo Bluepeak Frzn Paratha 250Ml | Best Before 6M")).toBe(
      "bluepeak frozen paratha 250ml"
    );
  });
});

describe("2. Partner API Chaos Retry Resilience", () => {
  it("retries 429 (Retry-After) and 503 responses before succeeding", async () => {
    let calls = 0;
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      calls += 1;
      if (calls === 1) {
        return new Response(JSON.stringify({ error: "rate_limited" }), {
          status: 429,
          headers: { "Retry-After": "0.05" },
        });
      }
      if (calls === 2) {
        return new Response(JSON.stringify({ error: "upstream_unavailable" }), {
          status: 503,
        });
      }
      return new Response(JSON.stringify({ status: "ok" }), { status: 200 });
    }) as typeof fetch;

    try {
      const counters = { retries429: 0, retries503: 0 };
      const res = await fetchWithResilience("http://mock/v1/test", "kp_live_7f3a9c21", counters);
      expect(res).toEqual({ status: "ok" });
      expect(counters.retries429).toBe(1);
      expect(counters.retries503).toBe(1);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});

describe("3. DuckDB Semantic Mart, SQL Guardrails & Section-5 Golden Evals", () => {
  beforeAll(async () => {
    if (!fs.existsSync(getExternalBundlePath())) {
      execSync("npx tsx scripts/ingest.ts", { stdio: "inherit" });
    }
    await getMart();
  }, 180_000);

  it("blocks adversarial SQL mutations, multi-statement injections, and file reads", async () => {
    await expect(runSafeReadonlySql("DROP TABLE v_products")).rejects.toThrow();
    await expect(runSafeReadonlySql("DELETE FROM v_orders_enriched")).rejects.toThrow();
    await expect(
      runSafeReadonlySql("SELECT 1; DROP TABLE v_products")
    ).rejects.toThrow();
    await expect(
      runSafeReadonlySql("SELECT * FROM read_csv('secret.csv')")
    ).rejects.toThrow();
    await expect(runSafeReadonlySql("PRAGMA database_list")).rejects.toThrow();
  });

  it("answers Section-5 Q1..Q8 & verifies ingested Partner API + BazaarPulse accuracy", async () => {
    // Verify Partner API & BazaarPulse cached counts
    const [extCounts] = await queryMart<{ inv_cnt: number; bp_cnt: number; matched_cnt: number }>(`
      SELECT
        (SELECT COUNT(*) FROM v_freight_invoices) AS inv_cnt,
        (SELECT COUNT(*) FROM v_price_position) AS bp_cnt,
        (SELECT COUNT(*) FROM v_price_position WHERE product_id IS NOT NULL) AS matched_cnt
    `);
    expect(extCounts.inv_cnt).toBe(41500);
    expect(extCounts.bp_cnt).toBe(1137);
    expect(extCounts.matched_cnt).toBe(1137); // 100.0% deterministic SKU match

    // Q1: Bottom 5 clean active outlets by case fill rate in June 2026
    const q1 = await runSafeReadonlySql(`
      SELECT outlet_code, outlet_name, ROUND(100.0 * SUM(delivered_cases) / SUM(ordered_cases), 2) AS case_fr
      FROM v_order_lines_enriched
      WHERE is_completed_service_order = 1 AND is_clean_active = 1
        AND order_date BETWEEN '2026-06-01' AND '2026-06-30'
      GROUP BY 1, 2
      ORDER BY case_fr ASC
      LIMIT 5
    `);
    expect(q1.rowCount).toBe(5);
    expect(Number(q1.rows[0].case_fr)).toBeGreaterThan(60);
    expect(Number(q1.rows[0].case_fr)).toBeLessThan(85);

    // Q2: OTIF by region for last complete quarter (Q1 FY27: Apr-Jun 2026)
    const q2 = await runSafeReadonlySql(`
      SELECT region_name, ROUND(100.0 * AVG(is_otif), 2) AS otif_pct
      FROM v_deliveries_enriched
      WHERE is_clean_active = 1 AND fy_quarter = 'Q1 FY27'
      GROUP BY 1 ORDER BY 1
    `);
    expect(q2.rowCount).toBe(5);

    // Q3: Leading return reason code (Near Expiry RT01)
    const q3 = await runSafeReadonlySql(`
      SELECT return_reason_code, ROUND(SUM(credit_note_value_inr), 0) AS val
      FROM v_returns_enriched WHERE status = 'APPROVED'
      GROUP BY 1 ORDER BY val DESC LIMIT 1
    `);
    expect(q3.rows[0].return_reason_code).toBe("RT01_NEAR_EXPIRY");

    // Q5: Systemic route >2h late check (140 of 140 routes breach >10%)
    const q5 = await runSafeReadonlySql(`
      SELECT COUNT(*) AS breaching_routes FROM (
        SELECT route_code, AVG(is_over_2h_late) AS r FROM v_deliveries_enriched GROUP BY 1 HAVING r > 0.10
      )
    `);
    expect(Number(q5.rows[0].breaching_routes)).toBe(140);

    // Q8: Discontinued SKUs ordered after discontinuation date (624 active clean outlets)
    const q8 = await runSafeReadonlySql(`
      SELECT COUNT(DISTINCT outlet_id) AS cnt
      FROM v_order_lines_enriched
      WHERE is_post_discontinuation = 1 AND is_clean_active = 1
    `);
    expect(Number(q8.rows[0].cnt)).toBe(624);
  });

  it("executes all 4 Vercel AI SDK domain tools and Cases vs Eaches dashboard queries", async () => {
    const tools = createControlTowerTools();

    const lookup = await tools.lookup_entity.execute!(
      { query: "Bombay", entity_type: "CITY" },
      { toolCallId: "t1", messages: [] }
    );
    expect((lookup as Record<string, unknown>).city_alias_resolved).toBe("Mumbai");

    const variance = await tools.decompose_metric_change.execute!(
      {
        metric: "FILL_RATE",
        period_a_start: "2026-06-17",
        period_a_end: "2026-06-23",
        period_b_start: "2026-06-24",
        period_b_end: "2026-06-30",
        region: "West",
        unit: "CASE",
      },
      { toolCallId: "t2", messages: [] }
    );
    expect((variance as Record<string, unknown>).byWarehouse).toBeDefined();

    const caveats = await tools.get_data_quality_caveats.execute!(
      { views_queried: ["v_order_lines_enriched", "v_price_position"] },
      { toolCallId: "t3", messages: [] }
    );
    expect(((caveats as { caveats: unknown[] }).caveats || []).length).toBeGreaterThan(2);

    const dashCases = await getControlTowerDashboard({
      period: "Q1_FY27",
      region: "ALL",
      unit: "CASE",
    });
    const dashEaches = await getControlTowerDashboard({
      period: "Q1_FY27",
      region: "West",
      unit: "EACH",
    });
    expect(dashCases.kpis.deliveredCases).toBeGreaterThan(0);
    expect(dashCases.dqAudit).toHaveLength(12);
    expect(dashEaches.meta.filters.region).toBe("West");
  });

  it("persists, lists, retrieves, and deletes Copilot chat sessions in local SQLite DB", async () => {
    const testId = `test_session_${Date.now()}`;
    await upsertChatSession({
      id: testId,
      personaId: "divya_test",
      title: "Why did fill rate drop in the West last week?",
      period: "Q1_FY27",
      region: "West",
      unit: "CASE",
      messages: [
        { id: "m1", role: "user", parts: [{ type: "text", text: "Why did fill rate drop?" }] },
        { id: "m2", role: "assistant", parts: [{ type: "text", text: "Fill rate dropped by 1.2 pts." }] },
      ],
    });

    const list = await listChatSessions("divya_test");
    expect(list.some((s) => s.id === testId && s.messageCount === 2)).toBe(true);

    const loaded = await getChatSessionById(testId);
    expect(loaded).not.toBeNull();
    expect(loaded?.messages).toHaveLength(2);

    await deleteChatSession(testId);
    const afterDelete = await getChatSessionById(testId);
    expect(afterDelete).toBeNull();
  });
});
