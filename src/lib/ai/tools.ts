import { tool } from "ai";
import { z } from "zod";
import { queryMart, runSafeReadonlySql } from "../db";

function esc(val: string): string {
  return val.replace(/'/g, "''");
}

const CITY_SYNONYMS: Record<string, string> = {
  bombay: "Mumbai",
  bangalore: "Bengaluru",
  blr: "Bengaluru",
  "new delhi": "Delhi",
  ncr: "Delhi",
  "delhi ncr": "Delhi",
  madras: "Chennai",
  calcutta: "Kolkata",
};

export function createControlTowerTools() {
  return {
    lookup_entity: tool({
      description:
        "Fuzzy-resolve free-text names of outlets, SKUs/products, warehouses, routes, carriers, or cities to canonical database codes/names BEFORE filtering in SQL.",
      inputSchema: z.object({
        query: z.string().describe("Free-text search term, e.g. 'Bombay', 'Bhiwandi', 'paneer', 'ColdLink', 'Anand'"),
        entity_type: z
          .enum(["ALL", "OUTLET", "PRODUCT", "WAREHOUSE", "ROUTE", "CARRIER", "CITY"])
          .default("ALL"),
      }),
      execute: async ({ query, entity_type }) => {
        const qNorm = query.trim().toLowerCase();
        const likePat = `%${esc(qNorm)}%`;
        const results: Record<string, unknown> = {};

        if (CITY_SYNONYMS[qNorm]) {
          results.city_alias_resolved = CITY_SYNONYMS[qNorm];
        }

        if (entity_type === "ALL" || entity_type === "CITY") {
          results.cities = await queryMart(
            `SELECT DISTINCT city, region_name, COUNT(*) AS outlets_count FROM v_clean_outlets WHERE LOWER(city) LIKE '${likePat}' OR LOWER(raw_city) LIKE '${likePat}' GROUP BY 1, 2 LIMIT 10`
          );
        }
        if (entity_type === "ALL" || entity_type === "WAREHOUSE") {
          results.warehouses = await queryMart(
            `SELECT warehouse_code, warehouse_name, city, region_name FROM v_warehouses WHERE LOWER(warehouse_name) LIKE '${likePat}' OR LOWER(warehouse_code) LIKE '${likePat}' OR LOWER(city) LIKE '${likePat}' LIMIT 10`
          );
        }
        if (entity_type === "ALL" || entity_type === "PRODUCT") {
          results.products = await queryMart(
            `SELECT sku_code, product_name, brand, category, mrp_inr, is_chilled, status FROM v_products WHERE LOWER(product_name) LIKE '${likePat}' OR LOWER(sku_code) LIKE '${likePat}' OR LOWER(category) LIKE '${likePat}' LIMIT 12`
          );
        }
        if (entity_type === "ALL" || entity_type === "OUTLET") {
          results.outlets = await queryMart(
            `SELECT outlet_code, outlet_name, city, region_name, channel, status, is_clean_active FROM v_clean_outlets WHERE LOWER(outlet_name) LIKE '${likePat}' OR LOWER(outlet_code) LIKE '${likePat}' LIMIT 12`
          );
        }
        if (entity_type === "ALL" || entity_type === "ROUTE") {
          results.routes = await queryMart(
            `SELECT route_code, route_name, warehouse_code, region_name, is_reefer FROM v_routes WHERE LOWER(route_code) LIKE '${likePat}' OR LOWER(route_name) LIKE '${likePat}' LIMIT 10`
          );
        }
        if (entity_type === "ALL" || entity_type === "CARRIER") {
          results.carriers = await queryMart(
            `SELECT carrier_id, carrier_name, mode, reefer_capable, sla_hours FROM v_carriers WHERE LOWER(carrier_name) LIKE '${likePat}' OR LOWER(carrier_id) LIKE '${likePat}' LIMIT 10`
          );
        }

        return results;
      },
    }),

    run_readonly_sql: tool({
      description:
        "Execute a read-only DuckDB SELECT / WITH analytical query over Kestrel's cleaned semantic views (v_order_lines_enriched, v_deliveries_enriched, v_returns_enriched, v_freight_invoices, v_price_position, v_inventory_latest, v_inventory_weekly, v_clean_outlets, v_products, v_warehouses, v_routes, v_regions, v_dq_audit). Returns rows, columns, and execution time.",
      inputSchema: z.object({
        purpose: z.string().describe("One-line explanation of what this SQL query computes"),
        sql: z.string().describe("Valid DuckDB SELECT or WITH query against v_* semantic views"),
      }),
      execute: async ({ sql, purpose }) => {
        try {
          const res = await runSafeReadonlySql(sql, 75);
          return {
            ok: true,
            purpose,
            sql,
            columns: res.columns,
            rowCount: res.rowCount,
            truncated: res.truncated,
            durationMs: res.durationMs,
            rows: res.rows,
          };
        } catch (err) {
          return {
            ok: false,
            purpose,
            sql,
            error: err instanceof Error ? err.message : String(err),
            hint: "Fix the SQL syntax or column names using the semantic view catalog in the system prompt and retry.",
          };
        }
      },
    }),

    decompose_metric_change: tool({
      description:
        "Deterministic root-cause driver decomposition between two date windows (period_a -> period_b) for FILL_RATE, OTIF, RETURNS_PCT, FREIGHT_PER_CASE, or CHILLED_EXCURSIONS. Breaks variance down by Warehouse, Category/Route, and Short/Delay/Return Reason Codes in one fast pass. Ideal for 'why did X drop/rise?' questions.",
      inputSchema: z.object({
        metric: z.enum([
          "FILL_RATE",
          "OTIF",
          "RETURNS_PCT",
          "FREIGHT_PER_CASE",
          "CHILLED_EXCURSIONS",
        ]),
        period_a_start: z.string().describe("Baseline start date YYYY-MM-DD"),
        period_a_end: z.string().describe("Baseline end date YYYY-MM-DD"),
        period_b_start: z.string().describe("Comparison/recent start date YYYY-MM-DD"),
        period_b_end: z.string().describe("Comparison/recent end date YYYY-MM-DD"),
        region: z.string().optional().default("ALL").describe("ALL or West, South, North, East, Central"),
        unit: z.enum(["CASE", "EACH"]).optional().default("CASE"),
      }),
      execute: async ({
        metric,
        period_a_start,
        period_a_end,
        period_b_start,
        period_b_end,
        region = "ALL",
        unit = "CASE",
      }) => {
        const regSql =
          region && region !== "ALL" ? `AND region_name = '${esc(region)}'` : "";
        const ordCol = unit === "EACH" ? "ordered_eaches" : "ordered_cases";
        const delCol = unit === "EACH" ? "delivered_eaches" : "delivered_cases";

        if (metric === "FILL_RATE") {
          const [headline, byWarehouse, byReason, byCategory, worstRoutes] = await Promise.all([
            queryMart(`
              SELECT
                ROUND(100.0 * SUM(CASE WHEN order_date BETWEEN '${esc(period_a_start)}' AND '${esc(period_a_end)}' THEN ${delCol} ELSE 0 END)
                  / NULLIF(SUM(CASE WHEN order_date BETWEEN '${esc(period_a_start)}' AND '${esc(period_a_end)}' THEN ${ordCol} ELSE 0 END), 0), 2) AS period_a_pct,
                ROUND(100.0 * SUM(CASE WHEN order_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}' THEN ${delCol} ELSE 0 END)
                  / NULLIF(SUM(CASE WHEN order_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}' THEN ${ordCol} ELSE 0 END), 0), 2) AS period_b_pct,
                COUNT(DISTINCT CASE WHEN order_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}' THEN order_id END) AS period_b_orders
              FROM v_order_lines_enriched
              WHERE is_completed_service_order = 1 AND is_clean_active = 1 ${regSql}
            `),
            queryMart(`
              SELECT
                warehouse_code, warehouse_name,
                ROUND(100.0 * SUM(CASE WHEN order_date BETWEEN '${esc(period_a_start)}' AND '${esc(period_a_end)}' THEN ${delCol} ELSE 0 END)
                  / NULLIF(SUM(CASE WHEN order_date BETWEEN '${esc(period_a_start)}' AND '${esc(period_a_end)}' THEN ${ordCol} ELSE 0 END), 0), 2) AS period_a_pct,
                ROUND(100.0 * SUM(CASE WHEN order_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}' THEN ${delCol} ELSE 0 END)
                  / NULLIF(SUM(CASE WHEN order_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}' THEN ${ordCol} ELSE 0 END), 0), 2) AS period_b_pct,
                ROUND(SUM(CASE WHEN order_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}' THEN (${ordCol} - ${delCol}) ELSE 0 END), 1) AS period_b_short_units
              FROM v_order_lines_enriched
              WHERE is_completed_service_order = 1 AND is_clean_active = 1 ${regSql}
              GROUP BY 1, 2
              ORDER BY (period_b_pct - period_a_pct) ASC
            `),
            queryMart(`
              SELECT
                short_reason_code,
                ROUND(SUM(CASE WHEN order_date BETWEEN '${esc(period_a_start)}' AND '${esc(period_a_end)}' THEN (${ordCol} - ${delCol}) ELSE 0 END), 1) AS period_a_short_units,
                ROUND(SUM(CASE WHEN order_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}' THEN (${ordCol} - ${delCol}) ELSE 0 END), 1) AS period_b_short_units
              FROM v_order_lines_enriched
              WHERE is_completed_service_order = 1 AND is_clean_active = 1 ${regSql}
              GROUP BY 1
              ORDER BY period_b_short_units DESC
            `),
            queryMart(`
              SELECT
                category,
                ROUND(100.0 * SUM(CASE WHEN order_date BETWEEN '${esc(period_a_start)}' AND '${esc(period_a_end)}' THEN ${delCol} ELSE 0 END)
                  / NULLIF(SUM(CASE WHEN order_date BETWEEN '${esc(period_a_start)}' AND '${esc(period_a_end)}' THEN ${ordCol} ELSE 0 END), 0), 2) AS period_a_pct,
                ROUND(100.0 * SUM(CASE WHEN order_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}' THEN ${delCol} ELSE 0 END)
                  / NULLIF(SUM(CASE WHEN order_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}' THEN ${ordCol} ELSE 0 END), 0), 2) AS period_b_pct
              FROM v_order_lines_enriched
              WHERE is_completed_service_order = 1 AND is_clean_active = 1 ${regSql}
              GROUP BY 1
              ORDER BY (period_b_pct - period_a_pct) ASC
            `),
            queryMart(`
              SELECT
                route_code, warehouse_code,
                COUNT(DISTINCT order_id) AS orders_b,
                ROUND(100.0 * SUM(${delCol}) / NULLIF(SUM(${ordCol}), 0), 2) AS period_b_fill_pct,
                ROUND(SUM(${ordCol} - ${delCol}), 1) AS short_units_b
              FROM v_order_lines_enriched
              WHERE is_completed_service_order = 1 AND is_clean_active = 1
                AND order_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}'
                ${regSql}
              GROUP BY 1, 2
              HAVING COUNT(DISTINCT order_id) >= 3
              ORDER BY period_b_fill_pct ASC
              LIMIT 5
            `),
          ]);
          return { metric, unit, region, headline: headline[0], byWarehouse, byReason, byCategory, worstRoutesInPeriodB: worstRoutes };
        }

        if (metric === "OTIF" || metric === "CHILLED_EXCURSIONS") {
          const flagExpr = metric === "OTIF" ? "is_otif" : "CASE WHEN is_chilled_delivery=1 THEN temperature_excursion_flag ELSE NULL END";
          const [headline, byWarehouse, byFailureReason] = await Promise.all([
            queryMart(`
              SELECT
                ROUND(100.0 * AVG(CASE WHEN order_date BETWEEN '${esc(period_a_start)}' AND '${esc(period_a_end)}' THEN ${flagExpr} END), 2) AS period_a_pct,
                ROUND(100.0 * AVG(CASE WHEN order_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}' THEN ${flagExpr} END), 2) AS period_b_pct,
                SUM(CASE WHEN order_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}' THEN 1 ELSE 0 END) AS period_b_deliveries
              FROM v_deliveries_enriched
              WHERE is_clean_active = 1 ${regSql}
            `),
            queryMart(`
              SELECT
                warehouse_code, warehouse_name,
                ROUND(100.0 * AVG(CASE WHEN order_date BETWEEN '${esc(period_a_start)}' AND '${esc(period_a_end)}' THEN ${flagExpr} END), 2) AS period_a_pct,
                ROUND(100.0 * AVG(CASE WHEN order_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}' THEN ${flagExpr} END), 2) AS period_b_pct
              FROM v_deliveries_enriched
              WHERE is_clean_active = 1 ${regSql}
              GROUP BY 1, 2
              ORDER BY period_b_pct ASC
            `),
            queryMart(`
              SELECT
                COALESCE(failure_reason_code, 'NONE_ON_TIME') AS failure_reason_code,
                SUM(CASE WHEN order_date BETWEEN '${esc(period_a_start)}' AND '${esc(period_a_end)}' THEN 1 ELSE 0 END) AS period_a_cnt,
                SUM(CASE WHEN order_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}' THEN 1 ELSE 0 END) AS period_b_cnt
              FROM v_deliveries_enriched
              WHERE is_clean_active = 1 ${regSql}
              GROUP BY 1
              ORDER BY period_b_cnt DESC
            `),
          ]);
          return { metric, region, headline: headline[0], byWarehouse, byFailureReason };
        }

        if (metric === "RETURNS_PCT") {
          const [byCategory, byReason] = await Promise.all([
            queryMart(`
              SELECT
                category,
                ROUND(SUM(CASE WHEN return_date BETWEEN '${esc(period_a_start)}' AND '${esc(period_a_end)}' THEN credit_note_value_inr ELSE 0 END), 0) AS period_a_returns_inr,
                ROUND(SUM(CASE WHEN return_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}' THEN credit_note_value_inr ELSE 0 END), 0) AS period_b_returns_inr
              FROM v_returns_enriched
              WHERE status = 'APPROVED' ${regSql}
              GROUP BY 1
              ORDER BY period_b_returns_inr DESC
            `),
            queryMart(`
              SELECT
                return_reason_code, reason_label,
                ROUND(SUM(CASE WHEN return_date BETWEEN '${esc(period_a_start)}' AND '${esc(period_a_end)}' THEN credit_note_value_inr ELSE 0 END), 0) AS period_a_returns_inr,
                ROUND(SUM(CASE WHEN return_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}' THEN credit_note_value_inr ELSE 0 END), 0) AS period_b_returns_inr
              FROM v_returns_enriched
              WHERE status = 'APPROVED' ${regSql}
              GROUP BY 1, 2
              ORDER BY period_b_returns_inr DESC
            `),
          ]);
          return { metric, region, byCategory, byReason };
        }

        // FREIGHT_PER_CASE
        const [byWarehouse, byCarrier] = await Promise.all([
          queryMart(`
            WITH f AS (
              SELECT warehouse_code,
                SUM(CASE WHEN service_date BETWEEN '${esc(period_a_start)}' AND '${esc(period_a_end)}' THEN total_billed_inr ELSE 0 END) AS fa,
                SUM(CASE WHEN service_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}' THEN total_billed_inr ELSE 0 END) AS fb
              FROM v_freight_invoices WHERE status IN ('PAID', 'PENDING') ${regSql} GROUP BY 1
            ),
            c AS (
              SELECT warehouse_code,
                SUM(CASE WHEN order_date BETWEEN '${esc(period_a_start)}' AND '${esc(period_a_end)}' THEN delivered_cases ELSE 0 END) AS ca,
                SUM(CASE WHEN order_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}' THEN delivered_cases ELSE 0 END) AS cb
              FROM v_order_lines_enriched WHERE is_completed_service_order = 1 AND is_clean_active = 1 ${regSql} GROUP BY 1
            )
            SELECT c.warehouse_code,
              ROUND(f.fa / NULLIF(c.ca, 0), 2) AS period_a_inr_per_case,
              ROUND(f.fb / NULLIF(c.cb, 0), 2) AS period_b_inr_per_case
            FROM c LEFT JOIN f ON c.warehouse_code = f.warehouse_code
            ORDER BY period_b_inr_per_case DESC
          `),
          queryMart(`
            SELECT carrier_id, carrier_name,
              ROUND(SUM(CASE WHEN service_date BETWEEN '${esc(period_a_start)}' AND '${esc(period_a_end)}' THEN total_billed_inr ELSE 0 END), 0) AS period_a_billed_inr,
              ROUND(SUM(CASE WHEN service_date BETWEEN '${esc(period_b_start)}' AND '${esc(period_b_end)}' THEN total_billed_inr ELSE 0 END), 0) AS period_b_billed_inr
            FROM v_freight_invoices WHERE status IN ('PAID', 'PENDING') ${regSql}
            GROUP BY 1, 2 ORDER BY period_b_billed_inr DESC
          `),
        ]);
        return { metric, region, byWarehouse, byCarrier };
      },
    }),

    get_data_quality_caveats: tool({
      description:
        "Retrieve verified Kestrel data-quality anomalies and metric-handling caveats for the semantic views queried so your answer includes accurate, transparent caveats.",
      inputSchema: z.object({
        views_queried: z
          .array(z.string())
          .describe("List of semantic views used, e.g. ['v_order_lines_enriched', 'v_deliveries_enriched']"),
      }),
      execute: async ({ views_queried }) => {
        const all = await queryMart<{
          issue_id: string;
          domain: string;
          severity: string;
          title: string;
          affected_rows: number;
          handling_rule: string;
        }>(`SELECT issue_id, domain, severity, title, affected_rows, handling_rule FROM v_dq_audit ORDER BY issue_id`);

        const joined = views_queried.join(" ").toLowerCase();
        const filtered = all.filter((r) => {
          if (joined.includes("order_line") || joined.includes("order")) {
            if (["DQ-01", "DQ-02", "DQ-03", "DQ-07", "DQ-08"].includes(r.issue_id)) return true;
          }
          if (joined.includes("outlet")) {
            if (["DQ-04", "DQ-05", "DQ-06"].includes(r.issue_id)) return true;
          }
          if (joined.includes("deliver")) {
            if (["DQ-01", "DQ-10"].includes(r.issue_id)) return true;
          }
          if (joined.includes("return")) {
            if (["DQ-09"].includes(r.issue_id)) return true;
          }
          if (joined.includes("freight") || joined.includes("carrier")) {
            if (["DQ-11"].includes(r.issue_id)) return true;
          }
          if (joined.includes("price") || joined.includes("bazaar")) {
            if (["DQ-06", "DQ-12"].includes(r.issue_id)) return true;
          }
          return false;
        });

        return {
          caveats: filtered.length > 0 ? filtered : all.slice(0, 4),
        };
      },
    }),
  };
}
