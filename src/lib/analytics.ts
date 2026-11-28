import { getMart, queryMart } from "./db";
import { PERIOD_RANGES, type GlobalFilters } from "./types";

const REGION_TO_CITIES: Record<string, string[]> = {
  ALL: ["Mumbai", "Bengaluru", "Delhi", "Chennai"],
  West: ["Mumbai"],
  South: ["Bengaluru", "Chennai"],
  North: ["Delhi"],
  East: [],
  Central: [],
};

function esc(val: string): string {
  return val.replace(/'/g, "''");
}

export async function getControlTowerDashboard(filters: GlobalFilters) {
  const mart = await getMart();
  const period = PERIOD_RANGES[filters.period] || PERIOD_RANGES.Q1_FY27;
  const regionFilterSql =
    filters.region && filters.region !== "ALL"
      ? `AND region_name = '${esc(filters.region)}'`
      : "";

  const ordCol = filters.unit === "EACH" ? "ordered_eaches" : "ordered_cases";
  const delCol = filters.unit === "EACH" ? "delivered_eaches" : "delivered_cases";

  const returnStatuses = filters.includePendingReturns
    ? `'APPROVED', 'PENDING'`
    : `'APPROVED'`;
  const freightStatuses = filters.includeDisputedFreight
    ? `'PAID', 'PENDING', 'DISPUTED'`
    : `'PAID', 'PENDING'`;
  const priceStockClause = filters.includeOutOfStockPrices ? `1=1` : `in_stock = TRUE`;

  const bpCities = REGION_TO_CITIES[filters.region] ?? REGION_TO_CITIES.ALL;
  const bpCityClause =
    filters.region === "ALL"
      ? "1=1"
      : bpCities.length > 0
      ? `city IN (${bpCities.map((c) => `'${esc(c)}'`).join(", ")})`
      : "1=0";

  // Execute independent OLAP queries in parallel against DuckDB in-memory columnar tables
  const [
    regionsList,
    serviceKpiRows,
    deliveryKpiRows,
    freightKpiRows,
    returnsKpiRows,
    inventoryExpiryRows,
    priceKpiRows,
    worstOutlets,
    worstRoutes,
    routesBreachSummary,
    warehousesScorecard,
    categoriesLeakage,
    serviceByRegion,
    monthlyServiceTrend,
    shortReasons,
    delayBuckets,
    discontinuedSummary,
    discontinuedTopOutlets,
    monthlyColdChainTrend,
    inventoryByWarehouse,
    freightByCarrier,
    returnsByReason,
    priceByCityCategory,
    priceByRetailer,
    top20SkusMumbai,
    dqAudit,
  ] = await Promise.all([
    queryMart(`SELECT region_id, region_code, region_name, regional_manager, hq_city FROM v_regions ORDER BY region_id`),

    // 1. Service KPIs (Current vs Previous period, both Cases and Eaches)
    queryMart<{
      cur_ord_c: number;
      cur_del_c: number;
      cur_ord_e: number;
      cur_del_e: number;
      cur_del_val: number;
      prev_ord_c: number;
      prev_del_c: number;
      prev_ord_e: number;
      prev_del_e: number;
      prev_del_val: number;
    }>(`
      SELECT
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.startDate}' AND '${period.endDate}' THEN ordered_cases ELSE 0 END), 0) AS cur_ord_c,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.startDate}' AND '${period.endDate}' THEN delivered_cases ELSE 0 END), 0) AS cur_del_c,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.startDate}' AND '${period.endDate}' THEN ordered_eaches ELSE 0 END), 0) AS cur_ord_e,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.startDate}' AND '${period.endDate}' THEN delivered_eaches ELSE 0 END), 0) AS cur_del_e,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.startDate}' AND '${period.endDate}' THEN delivered_value_inr ELSE 0 END), 0) AS cur_del_val,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.prevStartDate}' AND '${period.prevEndDate}' THEN ordered_cases ELSE 0 END), 0) AS prev_ord_c,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.prevStartDate}' AND '${period.prevEndDate}' THEN delivered_cases ELSE 0 END), 0) AS prev_del_c,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.prevStartDate}' AND '${period.prevEndDate}' THEN ordered_eaches ELSE 0 END), 0) AS prev_ord_e,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.prevStartDate}' AND '${period.prevEndDate}' THEN delivered_eaches ELSE 0 END), 0) AS prev_del_e,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.prevStartDate}' AND '${period.prevEndDate}' THEN delivered_value_inr ELSE 0 END), 0) AS prev_del_val
      FROM v_order_lines_enriched
      WHERE is_completed_service_order = 1
        AND is_clean_active = 1
        ${regionFilterSql}
    `),

    // 2. Delivery & Cold Chain KPIs
    queryMart<{
      cur_dels: number;
      cur_otif: number;
      cur_ontime: number;
      cur_infull: number;
      cur_chilled: number;
      cur_chilled_exc: number;
      cur_reefer_mismatch: number;
      prev_dels: number;
      prev_otif: number;
      prev_chilled: number;
      prev_chilled_exc: number;
    }>(`
      SELECT
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.startDate}' AND '${period.endDate}' THEN 1 ELSE 0 END), 0) AS cur_dels,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.startDate}' AND '${period.endDate}' THEN is_otif ELSE 0 END), 0) AS cur_otif,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.startDate}' AND '${period.endDate}' THEN is_on_time ELSE 0 END), 0) AS cur_ontime,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.startDate}' AND '${period.endDate}' THEN is_in_full ELSE 0 END), 0) AS cur_infull,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.startDate}' AND '${period.endDate}' THEN is_chilled_delivery ELSE 0 END), 0) AS cur_chilled,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.startDate}' AND '${period.endDate}' AND is_chilled_delivery = 1 THEN temperature_excursion_flag ELSE 0 END), 0) AS cur_chilled_exc,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.startDate}' AND '${period.endDate}' THEN is_reefer_mismatch ELSE 0 END), 0) AS cur_reefer_mismatch,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.prevStartDate}' AND '${period.prevEndDate}' THEN 1 ELSE 0 END), 0) AS prev_dels,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.prevStartDate}' AND '${period.prevEndDate}' THEN is_otif ELSE 0 END), 0) AS prev_otif,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.prevStartDate}' AND '${period.prevEndDate}' THEN is_chilled_delivery ELSE 0 END), 0) AS prev_chilled,
        COALESCE(SUM(CASE WHEN order_date BETWEEN '${period.prevStartDate}' AND '${period.prevEndDate}' AND is_chilled_delivery = 1 THEN temperature_excursion_flag ELSE 0 END), 0) AS prev_chilled_exc
      FROM v_deliveries_enriched
      WHERE is_clean_active = 1
        ${regionFilterSql}
    `),

    // 3. Freight KPIs
    queryMart<{ cur_freight: number; cur_detention: number; prev_freight: number }>(`
      SELECT
        COALESCE(SUM(CASE WHEN service_date BETWEEN '${period.startDate}' AND '${period.endDate}' THEN total_billed_inr ELSE 0 END), 0) AS cur_freight,
        COALESCE(SUM(CASE WHEN service_date BETWEEN '${period.startDate}' AND '${period.endDate}' THEN detention_inr ELSE 0 END), 0) AS cur_detention,
        COALESCE(SUM(CASE WHEN service_date BETWEEN '${period.prevStartDate}' AND '${period.prevEndDate}' THEN total_billed_inr ELSE 0 END), 0) AS prev_freight
      FROM v_freight_invoices
      WHERE status IN (${freightStatuses})
        ${regionFilterSql}
    `),

    // 4. Returns KPIs
    queryMart<{ cur_ret_val: number; cur_cc_ret_val: number; prev_ret_val: number }>(`
      SELECT
        COALESCE(SUM(CASE WHEN return_date BETWEEN '${period.startDate}' AND '${period.endDate}' THEN credit_note_value_inr ELSE 0 END), 0) AS cur_ret_val,
        COALESCE(SUM(CASE WHEN return_date BETWEEN '${period.startDate}' AND '${period.endDate}' AND is_cold_chain_related = 1 THEN credit_note_value_inr ELSE 0 END), 0) AS cur_cc_ret_val,
        COALESCE(SUM(CASE WHEN return_date BETWEEN '${period.prevStartDate}' AND '${period.prevEndDate}' THEN credit_note_value_inr ELSE 0 END), 0) AS prev_ret_val
      FROM v_returns_enriched
      WHERE status IN (${returnStatuses})
        ${regionFilterSql}
    `),

    // 5. Latest Inventory Near-Expiry (<=30d to expiry or 90+ ageing bucket)
    queryMart<{ near_exp_cases: number; near_exp_val: number; chilled_90plus_cases: number }>(`
      SELECT
        COALESCE(SUM(CASE WHEN days_to_expiry <= 30 OR ageing_bucket = '90+' THEN on_hand_cases ELSE 0 END), 0) AS near_exp_cases,
        COALESCE(SUM(CASE WHEN days_to_expiry <= 30 OR ageing_bucket = '90+' THEN on_hand_value_inr ELSE 0 END), 0) AS near_exp_val,
        COALESCE(SUM(CASE WHEN is_chilled = 1 AND ageing_bucket = '90+' THEN on_hand_cases ELSE 0 END), 0) AS chilled_90plus_cases
      FROM v_inventory_latest
      WHERE 1=1 ${regionFilterSql}
    `),

    // 6. Price Position KPIs
    queryMart<{
      avg_gap_pct: number | null;
      undercut_listings: number;
      total_listings: number;
      monitored_skus: number;
    }>(`
      SELECT
        ROUND(AVG(price_gap_vs_mrp_pct), 2) AS avg_gap_pct,
        COALESCE(SUM(CASE WHEN competitor_price_inr < kestrel_mrp_inr THEN 1 ELSE 0 END), 0) AS undercut_listings,
        COUNT(*) AS total_listings,
        COUNT(DISTINCT product_id) AS monitored_skus
      FROM v_price_position
      WHERE ${priceStockClause}
        AND ${bpCityClause}
    `),

    // 7. Immediate Worst Performers: Worst 25 Outlets by Fill Rate (supports 5-row pagination)
    queryMart<{
      outlet_code: string;
      outlet_name: string;
      city: string;
      region_name: string;
      channel: string;
      orders_count: number;
      ordered_units: number;
      delivered_units: number;
      fill_rate_pct: number;
      short_value_inr: number;
    }>(`
      SELECT
        outlet_code,
        outlet_name,
        city,
        region_name,
        channel,
        COUNT(DISTINCT order_id) AS orders_count,
        ROUND(SUM(${ordCol}), 1) AS ordered_units,
        ROUND(SUM(${delCol}), 1) AS delivered_units,
        ROUND(100.0 * SUM(${delCol}) / NULLIF(SUM(${ordCol}), 0), 2) AS fill_rate_pct,
        ROUND(SUM(ordered_value_inr - delivered_value_inr), 0) AS short_value_inr
      FROM v_order_lines_enriched
      WHERE is_completed_service_order = 1
        AND is_clean_active = 1
        AND order_date BETWEEN '${period.startDate}' AND '${period.endDate}'
        ${regionFilterSql}
      GROUP BY 1, 2, 3, 4, 5
      HAVING SUM(${ordCol}) > 0
      ORDER BY fill_rate_pct ASC, short_value_inr DESC
      LIMIT 25
    `),

    // 8. Immediate Worst Performers: Top 25 Routes by >2h Late % (supports 5-row pagination)
    queryMart<{
      route_code: string;
      route_name: string;
      warehouse_code: string;
      warehouse_name: string;
      region_name: string;
      is_reefer: number;
      deliveries_count: number;
      late_gt_2h_count: number;
      late_gt_2h_pct: number;
      otif_pct: number;
      avg_delay_min: number;
    }>(`
      SELECT
        route_code,
        route_name,
        warehouse_code,
        warehouse_name,
        region_name,
        is_reefer,
        COUNT(*) AS deliveries_count,
        SUM(is_over_2h_late) AS late_gt_2h_count,
        ROUND(100.0 * SUM(is_over_2h_late) / COUNT(*), 2) AS late_gt_2h_pct,
        ROUND(100.0 * SUM(is_otif) / COUNT(*), 2) AS otif_pct,
        ROUND(AVG(delay_minutes), 1) AS avg_delay_min
      FROM v_deliveries_enriched
      WHERE is_clean_active = 1
        AND order_date BETWEEN '${period.startDate}' AND '${period.endDate}'
        ${regionFilterSql}
      GROUP BY 1, 2, 3, 4, 5, 6
      HAVING COUNT(*) >= 5
      ORDER BY late_gt_2h_pct DESC, deliveries_count DESC
      LIMIT 25
    `),

    // 9. Systemic Route Breach Summary (Q5 insight)
    queryMart<{ total_routes: number; breaching_routes: number; min_late_pct: number; max_late_pct: number }>(`
      WITH rt AS (
        SELECT
          route_code,
          100.0 * SUM(is_over_2h_late) / COUNT(*) AS late_pct
        FROM v_deliveries_enriched
        WHERE is_clean_active = 1
          AND order_date BETWEEN '${period.startDate}' AND '${period.endDate}'
          ${regionFilterSql}
        GROUP BY route_code
      )
      SELECT
        COUNT(*) AS total_routes,
        COALESCE(SUM(CASE WHEN late_pct > 10.0 THEN 1 ELSE 0 END), 0) AS breaching_routes,
        ROUND(COALESCE(MIN(late_pct), 0), 2) AS min_late_pct,
        ROUND(COALESCE(MAX(late_pct), 0), 2) AS max_late_pct
      FROM rt
    `),

    // 10. Warehouse Scorecard (Service + OTIF + Cold Chain + Freight ₹/Case)
    queryMart(`
      WITH svc AS (
        SELECT
          warehouse_code,
          warehouse_name,
          region_name,
          SUM(ordered_cases) AS ord_cases,
          SUM(delivered_cases) AS del_cases,
          SUM(ordered_eaches) AS ord_eaches,
          SUM(delivered_eaches) AS del_eaches,
          SUM(delivered_value_inr) AS del_val
        FROM v_order_lines_enriched
        WHERE is_completed_service_order = 1
          AND is_clean_active = 1
          AND order_date BETWEEN '${period.startDate}' AND '${period.endDate}'
          ${regionFilterSql}
        GROUP BY 1, 2, 3
      ),
      del AS (
        SELECT
          warehouse_code,
          COUNT(*) AS dels,
          SUM(is_otif) AS otif_cnt,
          SUM(is_chilled_delivery) AS chilled_cnt,
          SUM(CASE WHEN is_chilled_delivery = 1 THEN temperature_excursion_flag ELSE 0 END) AS exc_cnt
        FROM v_deliveries_enriched
        WHERE is_clean_active = 1
          AND order_date BETWEEN '${period.startDate}' AND '${period.endDate}'
          ${regionFilterSql}
        GROUP BY 1
      ),
      frt AS (
        SELECT
          warehouse_code,
          SUM(total_billed_inr) AS freight_inr
        FROM v_freight_invoices
        WHERE status IN (${freightStatuses})
          AND service_date BETWEEN '${period.startDate}' AND '${period.endDate}'
          ${regionFilterSql}
        GROUP BY 1
      )
      SELECT
        s.warehouse_code,
        s.warehouse_name,
        s.region_name,
        ROUND(s.del_cases, 0) AS delivered_cases,
        ROUND(100.0 * s.del_cases / NULLIF(s.ord_cases, 0), 2) AS case_fill_rate_pct,
        ROUND(100.0 * s.del_eaches / NULLIF(s.ord_eaches, 0), 2) AS each_fill_rate_pct,
        ROUND(100.0 * d.otif_cnt / NULLIF(d.dels, 0), 2) AS otif_pct,
        ROUND(100.0 * d.exc_cnt / NULLIF(d.chilled_cnt, 0), 2) AS excursions_per_100_chilled,
        ROUND(COALESCE(f.freight_inr, 0), 0) AS freight_inr,
        ROUND(COALESCE(f.freight_inr, 0) / NULLIF(s.del_cases, 0), 2) AS freight_per_case_inr
      FROM svc s
      LEFT JOIN del d ON s.warehouse_code = d.warehouse_code
      LEFT JOIN frt f ON s.warehouse_code = f.warehouse_code
      ORDER BY otif_pct ASC, case_fill_rate_pct ASC
    `),

    // 11. Category Leakage & Service Table (Q3 insight)
    queryMart(`
      WITH disp AS (
        SELECT
          category,
          SUM(ordered_cases) AS ord_c,
          SUM(delivered_cases) AS del_c,
          SUM(ordered_eaches) AS ord_e,
          SUM(delivered_eaches) AS del_e,
          SUM(delivered_value_inr) AS del_val
        FROM v_order_lines_enriched
        WHERE is_completed_service_order = 1
          AND is_clean_active = 1
          AND order_date BETWEEN '${period.startDate}' AND '${period.endDate}'
          ${regionFilterSql}
        GROUP BY 1
      ),
      ret AS (
        SELECT
          category,
          SUM(credit_note_value_inr) AS ret_val,
          COUNT(*) AS ret_cnt
        FROM v_returns_enriched
        WHERE status IN (${returnStatuses})
          AND return_date BETWEEN '${period.startDate}' AND '${period.endDate}'
          ${regionFilterSql}
        GROUP BY 1
      ),
      top_reason AS (
        SELECT category, reason_label, ret_r_val
        FROM (
          SELECT
            category,
            reason_label,
            SUM(credit_note_value_inr) AS ret_r_val,
            ROW_NUMBER() OVER (PARTITION BY category ORDER BY SUM(credit_note_value_inr) DESC) AS rn
          FROM v_returns_enriched
          WHERE status IN (${returnStatuses})
            AND return_date BETWEEN '${period.startDate}' AND '${period.endDate}'
            ${regionFilterSql}
          GROUP BY 1, 2
        ) WHERE rn = 1
      )
      SELECT
        d.category,
        ROUND(d.del_val, 0) AS dispatch_value_inr,
        ROUND(COALESCE(r.ret_val, 0), 0) AS returns_value_inr,
        ROUND(100.0 * COALESCE(r.ret_val, 0) / NULLIF(d.del_val, 0), 2) AS returns_pct_of_dispatch,
        COALESCE(tr.reason_label, '—') AS leading_reason,
        ROUND(100.0 * d.del_c / NULLIF(d.ord_c, 0), 2) AS case_fill_rate_pct,
        ROUND(100.0 * d.del_e / NULLIF(d.ord_e, 0), 2) AS each_fill_rate_pct
      FROM disp d
      LEFT JOIN ret r ON d.category = r.category
      LEFT JOIN top_reason tr ON d.category = tr.category
      ORDER BY returns_value_inr DESC
    `),

    // 12. Service by Region (Q2 OTIF by Region)
    queryMart(`
      WITH svc AS (
        SELECT
          region_name,
          SUM(ordered_cases) AS ord_c,
          SUM(delivered_cases) AS del_c,
          SUM(ordered_eaches) AS ord_e,
          SUM(delivered_eaches) AS del_e,
          SUM(delivered_value_inr) AS del_val
        FROM v_order_lines_enriched
        WHERE is_completed_service_order = 1
          AND is_clean_active = 1
          AND order_date BETWEEN '${period.startDate}' AND '${period.endDate}'
        GROUP BY 1
      ),
      del AS (
        SELECT
          region_name,
          COUNT(*) AS dels,
          SUM(is_otif) AS otif_cnt,
          SUM(is_on_time) AS ontime_cnt,
          SUM(is_in_full) AS infull_cnt,
          SUM(is_over_2h_late) AS gt2h_cnt
        FROM v_deliveries_enriched
        WHERE is_clean_active = 1
          AND order_date BETWEEN '${period.startDate}' AND '${period.endDate}'
        GROUP BY 1
      )
      SELECT
        rg.region_name,
        rg.regional_manager,
        ROUND(100.0 * s.del_c / NULLIF(s.ord_c, 0), 2) AS case_fill_rate_pct,
        ROUND(100.0 * s.del_e / NULLIF(s.ord_e, 0), 2) AS each_fill_rate_pct,
        ROUND(100.0 * d.otif_cnt / NULLIF(d.dels, 0), 2) AS otif_pct,
        ROUND(100.0 * d.ontime_cnt / NULLIF(d.dels, 0), 2) AS on_time_pct,
        ROUND(100.0 * d.infull_cnt / NULLIF(d.dels, 0), 2) AS in_full_pct,
        ROUND(100.0 * d.gt2h_cnt / NULLIF(d.dels, 0), 2) AS late_gt_2h_pct,
        ROUND(s.del_c, 0) AS delivered_cases,
        ROUND(s.del_val, 0) AS dispatch_value_inr
      FROM v_regions rg
      LEFT JOIN svc s ON rg.region_name = s.region_name
      LEFT JOIN del d ON rg.region_name = d.region_name
      ORDER BY otif_pct ASC
    `),

    // 13. Monthly Service Trend (18m)
    queryMart(`
      WITH svc AS (
        SELECT
          order_month AS month,
          ROUND(100.0 * SUM(delivered_cases) / NULLIF(SUM(ordered_cases), 0), 2) AS case_fill_rate_pct,
          ROUND(100.0 * SUM(delivered_eaches) / NULLIF(SUM(ordered_eaches), 0), 2) AS each_fill_rate_pct
        FROM v_order_lines_enriched
        WHERE is_completed_service_order = 1
          AND is_clean_active = 1
          ${regionFilterSql}
        GROUP BY 1
      ),
      del AS (
        SELECT
          order_month AS month,
          ROUND(100.0 * SUM(is_otif) / COUNT(*), 2) AS otif_pct
        FROM v_deliveries_enriched
        WHERE is_clean_active = 1
          ${regionFilterSql}
        GROUP BY 1
      )
      SELECT s.month, s.case_fill_rate_pct, s.each_fill_rate_pct, d.otif_pct
      FROM svc s
      LEFT JOIN del d ON s.month = d.month
      ORDER BY s.month
    `),

    // 14. Short Reason Codes Breakdown
    queryMart(`
      SELECT
        short_reason_code,
        COUNT(*) AS lines_count,
        ROUND(SUM(${ordCol} - ${delCol}), 0) AS lost_units,
        ROUND(SUM(ordered_value_inr - delivered_value_inr), 0) AS lost_value_inr
      FROM v_order_lines_enriched
      WHERE is_completed_service_order = 1
        AND is_clean_active = 1
        AND order_date BETWEEN '${period.startDate}' AND '${period.endDate}'
        ${regionFilterSql}
      GROUP BY 1
      ORDER BY lost_value_inr DESC
    `),

    // 15. Delay Histogram
    queryMart(`
      SELECT
        CASE
          WHEN delay_minutes <= 0 THEN '1. On-Time / Early (<=0m)'
          WHEN delay_minutes <= 30 THEN '2. SLA Grace (1-30m)'
          WHEN delay_minutes <= 60 THEN '3. Moderate (31-60m)'
          WHEN delay_minutes <= 120 THEN '4. Late (61-120m)'
          ELSE '5. Severe (>120m)'
        END AS bucket,
        COUNT(*) AS deliveries_count,
        ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS share_pct
      FROM v_deliveries_enriched
      WHERE is_clean_active = 1
        AND order_date BETWEEN '${period.startDate}' AND '${period.endDate}'
        ${regionFilterSql}
      GROUP BY 1
      ORDER BY 1
    `),

    // 16. Discontinued SKUs Post-Discontinuation Systemic Summary (Q8 insight)
    queryMart<{
      affected_active_outlets: number;
      total_active_outlets: number;
      post_disc_lines: number;
      post_disc_skus: number;
      post_disc_value_inr: number;
    }>(`
      SELECT
        (SELECT COUNT(DISTINCT outlet_id) FROM v_order_lines_enriched WHERE is_post_discontinuation = 1 AND is_clean_active = 1 ${regionFilterSql}) AS affected_active_outlets,
        (SELECT COUNT(*) FROM v_clean_outlets WHERE is_clean_active = 1 ${regionFilterSql}) AS total_active_outlets,
        COALESCE(SUM(CASE WHEN is_post_discontinuation = 1 THEN 1 ELSE 0 END), 0) AS post_disc_lines,
        COUNT(DISTINCT CASE WHEN is_post_discontinuation = 1 THEN product_id END) AS post_disc_skus,
        ROUND(COALESCE(SUM(CASE WHEN is_post_discontinuation = 1 THEN ordered_value_inr ELSE 0 END), 0), 0) AS post_disc_value_inr
      FROM v_order_lines_enriched
      WHERE is_clean_active = 1
        ${regionFilterSql}
    `),

    // 17. Top 25 Outlets ordering discontinued SKUs after discontinuation date
    queryMart<{
      outlet_code: string;
      outlet_name: string;
      city: string;
      region_name: string;
      post_disc_lines: number;
      distinct_disc_skus: number;
      ordered_value_inr: number;
    }>(`
      SELECT
        outlet_code,
        outlet_name,
        city,
        region_name,
        COUNT(*) AS post_disc_lines,
        COUNT(DISTINCT product_id) AS distinct_disc_skus,
        ROUND(SUM(ordered_value_inr), 0) AS ordered_value_inr
      FROM v_order_lines_enriched
      WHERE is_post_discontinuation = 1
        AND is_clean_active = 1
        ${regionFilterSql}
      GROUP BY 1, 2, 3, 4
      ORDER BY ordered_value_inr DESC
      LIMIT 25
    `),

    // 18. Monthly Cold Chain Excursions per 100 Chilled Deliveries (Q4)
    queryMart(`
      SELECT
        order_month AS month,
        SUM(is_chilled_delivery) AS chilled_deliveries,
        SUM(CASE WHEN is_chilled_delivery = 1 THEN temperature_excursion_flag ELSE 0 END) AS excursions_count,
        ROUND(
          100.0 * SUM(CASE WHEN is_chilled_delivery = 1 THEN temperature_excursion_flag ELSE 0 END)
          / NULLIF(SUM(is_chilled_delivery), 0),
          2
        ) AS excursions_per_100,
        SUM(is_reefer_mismatch) AS reefer_mismatches
      FROM v_deliveries_enriched
      WHERE is_clean_active = 1
        ${regionFilterSql}
      GROUP BY 1
      ORDER BY 1
    `),

    // 19. Inventory Ageing & Near-Expiry by Warehouse (Latest Snapshot)
    queryMart(`
      SELECT
        warehouse_code,
        warehouse_name,
        region_name,
        SUM(CASE WHEN ageing_bucket = '0-30' THEN on_hand_cases ELSE 0 END) AS cases_0_30,
        SUM(CASE WHEN ageing_bucket = '31-60' THEN on_hand_cases ELSE 0 END) AS cases_31_60,
        SUM(CASE WHEN ageing_bucket = '61-90' THEN on_hand_cases ELSE 0 END) AS cases_61_90,
        SUM(CASE WHEN ageing_bucket = '90+' THEN on_hand_cases ELSE 0 END) AS cases_90_plus,
        ROUND(SUM(CASE WHEN ageing_bucket = '90+' THEN on_hand_value_inr ELSE 0 END), 0) AS value_90_plus_inr,
        SUM(damaged_cases + blocked_cases) AS unsellable_cases
      FROM v_inventory_latest
      WHERE 1=1 ${regionFilterSql}
      GROUP BY 1, 2, 3
      ORDER BY value_90_plus_inr DESC
    `),

    // 20. Carrier Billing & Leakage Scorecard
    queryMart(`
      SELECT
        carrier_id,
        carrier_name,
        carrier_mode,
        carrier_reefer_capable,
        carrier_sla_hours,
        COUNT(*) AS invoices_count,
        ROUND(SUM(CASE WHEN status IN (${freightStatuses}) THEN total_billed_inr ELSE 0 END), 0) AS active_billed_inr,
        ROUND(SUM(CASE WHEN status IN (${freightStatuses}) THEN detention_inr ELSE 0 END), 0) AS detention_inr,
        ROUND(SUM(CASE WHEN status = 'DISPUTED' THEN total_billed_inr ELSE 0 END), 0) AS disputed_inr,
        ROUND(100.0 * SUM(CASE WHEN status = 'DISPUTED' THEN 1 ELSE 0 END) / NULLIF(COUNT(*), 0), 1) AS disputed_pct,
        ROUND(AVG(total_billed_inr / NULLIF(distance_km, 0)), 1) AS avg_inr_per_km
      FROM v_freight_invoices
      WHERE service_date BETWEEN '${period.startDate}' AND '${period.endDate}'
        ${regionFilterSql}
      GROUP BY 1, 2, 3, 4, 5
      ORDER BY active_billed_inr DESC
    `),

    // 21. Returns by Reason Code
    queryMart(`
      SELECT
        return_reason_code,
        reason_label,
        is_cold_chain_related,
        COUNT(*) AS credit_notes_count,
        ROUND(SUM(return_cases), 0) AS return_cases,
        ROUND(SUM(credit_note_value_inr), 0) AS credit_value_inr,
        ROUND(100.0 * SUM(credit_note_value_inr) / NULLIF(SUM(SUM(credit_note_value_inr)) OVER (), 0), 1) AS share_pct
      FROM v_returns_enriched
      WHERE status IN (${returnStatuses})
        AND return_date BETWEEN '${period.startDate}' AND '${period.endDate}'
        ${regionFilterSql}
      GROUP BY 1, 2, 3
      ORDER BY credit_value_inr DESC
    `),

    // 22. Price Position by City x Category
    queryMart(`
      SELECT
        city,
        category,
        COUNT(*) AS listings_count,
        COUNT(DISTINCT product_id) AS skus_count,
        ROUND(AVG(price_gap_vs_mrp_pct), 2) AS avg_gap_pct,
        ROUND(MIN(price_gap_vs_mrp_pct), 2) AS deepest_undercut_pct,
        SUM(CASE WHEN competitor_price_inr < kestrel_mrp_inr THEN 1 ELSE 0 END) AS undercut_count
      FROM v_price_position
      WHERE ${priceStockClause}
      GROUP BY 1, 2
      ORDER BY city, avg_gap_pct ASC
    `),

    // 23. Price Position by Retailer
    queryMart(`
      SELECT
        retailer,
        COUNT(*) AS total_listings,
        SUM(CASE WHEN in_stock THEN 1 ELSE 0 END) AS in_stock_listings,
        ROUND(AVG(CASE WHEN ${priceStockClause} THEN price_gap_vs_mrp_pct END), 2) AS avg_gap_pct,
        ROUND(MIN(CASE WHEN ${priceStockClause} THEN price_gap_vs_mrp_pct END), 2) AS deepest_undercut_pct,
        SUM(CASE WHEN ${priceStockClause} AND competitor_price_inr < kestrel_mrp_inr THEN 1 ELSE 0 END) AS undercut_count
      FROM v_price_position
      GROUP BY 1
      ORDER BY avg_gap_pct ASC
    `),

    // 24. Top 20 SKUs by Dispatch Value vs Lowest Competitor Price (LEFT JOIN per Q6)
    queryMart(`
      WITH top_skus AS (
        SELECT
          product_id,
          sku_code,
          product_name,
          brand,
          category,
          ROUND(SUM(delivered_value_inr), 0) AS period_dispatch_value_inr
        FROM v_order_lines_enriched
        WHERE is_completed_service_order = 1
          AND is_clean_active = 1
          AND order_date BETWEEN '${period.startDate}' AND '${period.endDate}'
          ${regionFilterSql}
        GROUP BY 1, 2, 3, 4, 5
        ORDER BY period_dispatch_value_inr DESC
        LIMIT 20
      ),
      city_obs AS (
        SELECT
          product_id,
          MIN(competitor_price_inr) AS min_comp_price_inr,
          ARG_MIN(retailer, competitor_price_inr) AS cheapest_retailer,
          ARG_MIN(city, competitor_price_inr) AS cheapest_city,
          COUNT(*) AS obs_count
        FROM v_price_position
        WHERE ${priceStockClause}
          AND ${bpCityClause}
        GROUP BY product_id
      )
      SELECT
        t.sku_code,
        t.product_name,
        t.brand,
        t.category,
        t.period_dispatch_value_inr,
        p.mrp_inr AS kestrel_mrp_inr,
        c.min_comp_price_inr,
        c.cheapest_retailer,
        c.cheapest_city,
        COALESCE(c.obs_count, 0) AS observations_count,
        CASE
          WHEN c.min_comp_price_inr IS NULL THEN NULL
          ELSE ROUND(100.0 * (c.min_comp_price_inr - p.mrp_inr) / NULLIF(p.mrp_inr, 0), 2)
        END AS min_gap_vs_mrp_pct
      FROM top_skus t
      JOIN v_products p ON t.product_id = p.product_id
      LEFT JOIN city_obs c ON t.product_id = c.product_id
      ORDER BY t.period_dispatch_value_inr DESC
    `),

    // 25. Data Quality Audit Ledger
    queryMart(`SELECT * FROM v_dq_audit ORDER BY issue_id`),
  ]);

  const s = serviceKpiRows[0];
  const d = deliveryKpiRows[0];
  const f = freightKpiRows[0];
  const r = returnsKpiRows[0];
  const inv = inventoryExpiryRows[0];
  const pr = priceKpiRows[0];

  const caseFillCur = s.cur_ord_c > 0 ? (100 * s.cur_del_c) / s.cur_ord_c : 0;
  const caseFillPrev = s.prev_ord_c > 0 ? (100 * s.prev_del_c) / s.prev_ord_c : 0;
  const eachFillCur = s.cur_ord_e > 0 ? (100 * s.cur_del_e) / s.cur_ord_e : 0;
  const eachFillPrev = s.prev_ord_e > 0 ? (100 * s.prev_del_e) / s.prev_ord_e : 0;

  const activeFillCur = filters.unit === "EACH" ? eachFillCur : caseFillCur;
  const activeFillPrev = filters.unit === "EACH" ? eachFillPrev : caseFillPrev;

  const otifCur = d.cur_dels > 0 ? (100 * d.cur_otif) / d.cur_dels : 0;
  const otifPrev = d.prev_dels > 0 ? (100 * d.prev_otif) / d.prev_dels : 0;

  const excCur = d.cur_chilled > 0 ? (100 * d.cur_chilled_exc) / d.cur_chilled : 0;
  const excPrev = d.prev_chilled > 0 ? (100 * d.prev_chilled_exc) / d.prev_chilled : 0;

  const freightPerCaseCur = s.cur_del_c > 0 ? f.cur_freight / s.cur_del_c : 0;
  const freightPerCasePrev = s.prev_del_c > 0 ? f.prev_freight / s.prev_del_c : 0;

  const returnsPctCur = s.cur_del_val > 0 ? (100 * r.cur_ret_val) / s.cur_del_val : 0;
  const returnsPctPrev = s.prev_del_val > 0 ? (100 * r.prev_ret_val) / s.prev_del_val : 0;

  return {
    meta: {
      filters,
      periodRange: period,
      anchorDate: "2026-06-30",
      externalLoaded: mart.externalLoaded,
      ingestedAt: mart.ingestedAt,
      regions: regionsList,
      monitoredPriceCities: bpCities,
    },
    kpis: {
      fillRatePct: Number(activeFillCur.toFixed(2)),
      fillRatePrevPct: Number(activeFillPrev.toFixed(2)),
      fillRateDeltaPts: Number((activeFillCur - activeFillPrev).toFixed(2)),
      caseFillRatePct: Number(caseFillCur.toFixed(2)),
      eachFillRatePct: Number(eachFillCur.toFixed(2)),
      caseVsEachSpreadPts: Number((caseFillCur - eachFillCur).toFixed(2)),
      deliveredCases: Math.round(s.cur_del_c),
      deliveredEaches: Math.round(s.cur_del_e),
      dispatchValueInr: Math.round(s.cur_del_val),

      otifPct: Number(otifCur.toFixed(2)),
      otifPrevPct: Number(otifPrev.toFixed(2)),
      otifDeltaPts: Number((otifCur - otifPrev).toFixed(2)),
      onTimePct: d.cur_dels > 0 ? Number(((100 * d.cur_ontime) / d.cur_dels).toFixed(2)) : 0,
      inFullPct: d.cur_dels > 0 ? Number(((100 * d.cur_infull) / d.cur_dels).toFixed(2)) : 0,
      deliveriesCount: d.cur_dels,

      chilledExcursionsPer100: Number(excCur.toFixed(2)),
      chilledExcursionsPrevPer100: Number(excPrev.toFixed(2)),
      chilledExcursionsDelta: Number((excCur - excPrev).toFixed(2)),
      chilledExcursionsCount: d.cur_chilled_exc,
      chilledDeliveriesCount: d.cur_chilled,
      reeferMismatchCount: d.cur_reefer_mismatch,
      nearExpiryCases: inv.near_exp_cases,
      nearExpiryValueInr: Math.round(inv.near_exp_val),

      freightPerCaseInr: Number(freightPerCaseCur.toFixed(2)),
      freightPerCasePrevInr: Number(freightPerCasePrev.toFixed(2)),
      freightPerCaseDeltaInr: Number((freightPerCaseCur - freightPerCasePrev).toFixed(2)),
      totalFreightInr: Math.round(f.cur_freight),
      totalDetentionInr: Math.round(f.cur_detention),

      returnsPctOfDispatch: Number(returnsPctCur.toFixed(2)),
      returnsPctPrev: Number(returnsPctPrev.toFixed(2)),
      returnsPctDeltaPts: Number((returnsPctCur - returnsPctPrev).toFixed(2)),
      totalReturnsInr: Math.round(r.cur_ret_val),
      coldChainReturnsInr: Math.round(r.cur_cc_ret_val),

      avgPriceGapVsMrpPct: pr.avg_gap_pct,
      undercutListingsCount: pr.undercut_listings,
      totalPriceListings: pr.total_listings,
      monitoredSkusCount: pr.monitored_skus,
    },
    worstPerformers: {
      outlets: worstOutlets,
      routes: worstRoutes,
      routesBreachSummary: routesBreachSummary[0],
      warehouses: warehousesScorecard,
      categories: categoriesLeakage,
    },
    service: {
      byRegion: serviceByRegion,
      monthlyTrend: monthlyServiceTrend,
      shortReasons,
      delayBuckets,
      discontinuedSummary: discontinuedSummary[0],
      discontinuedTopOutlets,
    },
    coldChain: {
      monthlyTrend: monthlyColdChainTrend,
      inventoryByWarehouse,
    },
    money: {
      freightByCarrier,
      returnsByReason,
    },
    pricing: {
      byCityCategory: priceByCityCategory,
      byRetailer: priceByRetailer,
      top20Skus: top20SkusMumbai,
    },
    dqAudit,
  };
}

export type DashboardData = Awaited<ReturnType<typeof getControlTowerDashboard>>;
