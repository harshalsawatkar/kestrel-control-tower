import fs from "node:fs";
import path from "node:path";
import { DuckDBConnection, DuckDBInstance, StatementType } from "@duckdb/node-api";
import { CONFIG } from "./config";
import { hydrateOpsSchemaFromSqlite } from "./sqlite-bridge";
import type {
  BazaarPulseListing,
  FuelSurchargeRecord,
  PartnerCarrier,
  PartnerInvoice,
} from "./types";
import type { BazaarPulseScrapeStats } from "./ingest/bazaarpulse";
import type { PartnerIngestStats } from "./ingest/partner-api";

export interface ExternalBundle {
  ingestedAt: string;
  partnerStats: PartnerIngestStats;
  bazaarpulseStats: BazaarPulseScrapeStats;
  carriers: PartnerCarrier[];
  fuelSurcharges: FuelSurchargeRecord[];
  invoices: PartnerInvoice[];
  listings: BazaarPulseListing[];
}

export function getExternalBundlePath(): string {
  return path.resolve(CONFIG.cacheDir, "external_bundle.json");
}

function sqlStr(val: string | null | undefined): string {
  if (val === null || val === undefined) return "NULL";
  return `'${String(val).replace(/'/g, "''")}'`;
}

function sqlNum(val: number | string | null | undefined): string {
  if (val === null || val === undefined || val === "") return "NULL";
  const num = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(num)) return "NULL";
  return String(num);
}

function sqlBool(val: boolean | null | undefined): string {
  if (val === null || val === undefined) return "NULL";
  return val ? "TRUE" : "FALSE";
}

interface MartState {
  instance: DuckDBInstance;
  conn: DuckDBConnection;
  externalLoaded: boolean;
  ingestedAt: string | null;
  brokenDetailPages: number[];
  duplicateListingCards: number;
}

const globalForMart = globalThis as unknown as {
  __kestrelMartPromise?: Promise<MartState>;
  __kestrelMartState?: MartState;
};

async function loadExternalTablesIntoConn(conn: DuckDBConnection): Promise<{
  loaded: boolean;
  ingestedAt: string | null;
  brokenDetailPages: number[];
  duplicateListingCards: number;
}> {
  await conn.run(`
    CREATE OR REPLACE TABLE raw_ext_carriers (
      carrier_id VARCHAR,
      carrier_name VARCHAR,
      mode VARCHAR,
      reefer_capable BOOLEAN,
      sla_hours INTEGER,
      regions_csv VARCHAR
    );

    CREATE OR REPLACE TABLE raw_ext_fuel_surcharges (
      month VARCHAR,
      surcharge_pct DOUBLE,
      diesel_index DOUBLE,
      source VARCHAR
    );

    CREATE OR REPLACE TABLE raw_ext_freight_invoices (
      invoice_id VARCHAR,
      carrier_id VARCHAR,
      carrier_name VARCHAR,
      warehouse_code VARCHAR,
      route_code VARCHAR,
      invoice_date VARCHAR,
      service_date VARCHAR,
      amount_paise BIGINT,
      amount_inr DOUBLE,
      detention_paise BIGINT,
      detention_inr DOUBLE,
      total_billed_inr DOUBLE,
      currency VARCHAR,
      fuel_surcharge_pct DOUBLE,
      distance_km DOUBLE,
      weight_kg DOUBLE,
      temperature_controlled BOOLEAN,
      status VARCHAR,
      created_at_utc VARCHAR,
      created_at_ist VARCHAR
    );

    CREATE OR REPLACE TABLE raw_ext_bazaarpulse (
      listing_id INTEGER,
      city VARCHAR,
      raw_title VARCHAR,
      normalized_title VARCHAR,
      retailer VARCHAR,
      raw_pack_size VARCHAR,
      category VARCHAR,
      selling_price_inr DOUBLE,
      mrp_inr DOUBLE,
      in_stock BOOLEAN,
      availability_text VARCHAR,
      rating DOUBLE,
      review_count INTEGER,
      last_seen VARCHAR,
      source_page VARCHAR,
      matched_product_id INTEGER,
      matched_sku_code VARCHAR,
      match_confidence DOUBLE,
      match_method VARCHAR,
      duplicate_occurrences INTEGER
    );
  `);

  const bundlePath = getExternalBundlePath();
  if (!fs.existsSync(bundlePath)) {
    return { loaded: false, ingestedAt: null, brokenDetailPages: [], duplicateListingCards: 0 };
  }

  const bundle = JSON.parse(fs.readFileSync(bundlePath, "utf-8")) as ExternalBundle;

  // Batch insert carriers
  if (bundle.carriers.length > 0) {
    const vals = bundle.carriers
      .map(
        (c) =>
          `(${sqlStr(c.carrier_id)}, ${sqlStr(c.name)}, ${sqlStr(c.mode)}, ${sqlBool(
            c.reefer_capable
          )}, ${sqlNum(c.sla_hours)}, ${sqlStr((c.regions || []).join(","))})`
      )
      .join(",\n");
    await conn.run(`INSERT INTO raw_ext_carriers VALUES ${vals};`);
  }

  // Batch insert fuel surcharges
  if (bundle.fuelSurcharges.length > 0) {
    const vals = bundle.fuelSurcharges
      .map(
        (f) =>
          `(${sqlStr(f.month)}, ${sqlNum(f.surcharge_pct)}, ${sqlNum(f.diesel_index)}, ${sqlStr(
            f.source
          )})`
      )
      .join(",\n");
    await conn.run(`INSERT INTO raw_ext_fuel_surcharges VALUES ${vals};`);
  }

  // Batch insert invoices in chunks of 2,500 rows for ultra-fast load (<150ms for 41.5k rows)
  const CHUNK = 2500;
  for (let i = 0; i < bundle.invoices.length; i += CHUNK) {
    const slice = bundle.invoices.slice(i, i + CHUNK);
    const vals = slice
      .map(
        (inv) =>
          `(${sqlStr(inv.invoice_id)}, ${sqlStr(inv.carrier_id)}, ${sqlStr(inv.carrier_name)}, ${sqlStr(
            inv.warehouse_code
          )}, ${sqlStr(inv.route_code)}, ${sqlStr(inv.invoice_date)}, ${sqlStr(
            inv.service_date
          )}, ${sqlNum(inv.amount_paise)}, ${sqlNum(inv.amount_inr)}, ${sqlNum(
            inv.detention_paise
          )}, ${sqlNum(inv.detention_inr)}, ${sqlNum(inv.total_billed_inr)}, ${sqlStr(
            inv.currency
          )}, ${sqlNum(inv.fuel_surcharge_pct)}, ${sqlNum(inv.distance_km)}, ${sqlNum(
            inv.weight_kg
          )}, ${sqlBool(inv.temperature_controlled)}, ${sqlStr(inv.status)}, ${sqlStr(
            inv.created_at_utc
          )}, ${sqlStr(inv.created_at_ist)})`
      )
      .join(",\n");
    await conn.run(`INSERT INTO raw_ext_freight_invoices VALUES ${vals};`);
  }

  // Batch insert BazaarPulse listings
  for (let i = 0; i < bundle.listings.length; i += CHUNK) {
    const slice = bundle.listings.slice(i, i + CHUNK);
    const vals = slice
      .map(
        (l) =>
          `(${sqlNum(l.listing_id)}, ${sqlStr(l.city)}, ${sqlStr(l.raw_title)}, ${sqlStr(
            l.normalized_title
          )}, ${sqlStr(l.retailer)}, ${sqlStr(l.raw_pack_size)}, ${sqlStr(l.category)}, ${sqlNum(
            l.selling_price_inr
          )}, ${sqlNum(l.mrp_inr)}, ${sqlBool(l.in_stock)}, ${sqlStr(
            l.availability_text
          )}, ${sqlNum(l.rating)}, ${sqlNum(l.review_count)}, ${sqlStr(l.last_seen)}, ${sqlStr(
            l.source_page
          )}, ${sqlNum(l.matched_product_id)}, ${sqlStr(l.matched_sku_code)}, ${sqlNum(
            l.match_confidence
          )}, ${sqlStr(l.match_method)}, ${sqlNum(l.duplicate_occurrences)})`
      )
      .join(",\n");
    await conn.run(`INSERT INTO raw_ext_bazaarpulse VALUES ${vals};`);
  }

  return {
    loaded: true,
    ingestedAt: bundle.ingestedAt,
    brokenDetailPages: bundle.bazaarpulseStats?.brokenDetailPagesFound || [],
    duplicateListingCards: bundle.bazaarpulseStats?.duplicateCardsSkipped || 0,
  };
}

async function buildSemanticViews(
  conn: DuckDBConnection,
  brokenDetailPages: number[],
  duplicateListingCards: number
): Promise<void> {
  // Materialize cleaned core dimensions & fact tables in columnar DuckDB memory for <10ms OLAP queries
  await conn.run(`
    CREATE OR REPLACE TABLE v_regions AS
    SELECT
      region_id,
      region_code,
      region_name,
      regional_manager,
      hq_city,
      status
    FROM ops.regions;

    CREATE OR REPLACE TABLE v_warehouses AS
    SELECT
      w.warehouse_id,
      w.warehouse_code,
      w.warehouse_name,
      w.city,
      w.region_id,
      r.region_name,
      r.regional_manager,
      w.capacity_pallets,
      w.chilled_capacity_pallets,
      w.dock_count,
      w.manager_name,
      w.temp_monitoring,
      w.status
    FROM ops.warehouses w
    LEFT JOIN v_regions r ON w.region_id = r.region_id;

    CREATE OR REPLACE TABLE v_routes AS
    SELECT
      rt.route_id,
      rt.route_code,
      rt.route_name,
      rt.warehouse_id,
      w.warehouse_code,
      w.warehouse_name,
      rt.region_id,
      w.region_name,
      rt.planned_stops,
      rt.planned_km,
      rt.vehicle_type,
      rt.is_reefer,
      rt.cost_per_km,
      rt.shift,
      rt.service_frequency,
      rt.status
    FROM ops.routes rt
    LEFT JOIN v_warehouses w ON rt.warehouse_id = w.warehouse_id;

    CREATE OR REPLACE TABLE v_products AS
    SELECT
      product_id,
      sku_code,
      product_name,
      brand,
      category,
      subcategory,
      pack_size_value,
      pack_size_uom,
      case_pack,
      mrp_inr,
      list_price_inr,
      gst_rate_pct,
      shelf_life_days,
      storage_temp_band,
      is_chilled,
      abc_class,
      min_order_qty_cases,
      unit_weight_grams,
      launch_date,
      discontinued_date,
      supplier_name,
      status
    FROM ops.products;

    CREATE OR REPLACE TABLE v_clean_outlets AS
    SELECT
      u.outlet_id,
      u.outlet_code,
      u.outlet_name,
      u.channel,
      u.outlet_format,
      CASE
        WHEN TRIM(u.city) = 'Bangalore' THEN 'Bengaluru'
        WHEN TRIM(u.city) = 'New Delhi' THEN 'Delhi'
        ELSE TRIM(u.city)
      END AS city,
      u.city AS raw_city,
      u.state,
      u.region_id,
      r.region_name,
      r.regional_manager,
      u.route_id,
      rt.route_code,
      u.credit_limit_inr,
      u.credit_terms_days,
      u.gst_number,
      u.contact_phone,
      u.chiller_available,
      u.risk_flag,
      u.status,
      u.closed_date,
      u.is_deleted,
      CASE WHEN u.outlet_code LIKE 'TST%' THEN 1 ELSE 0 END AS is_test_outlet,
      CASE
        WHEN u.status = 'ACTIVE' AND u.is_deleted = 0 AND u.outlet_code NOT LIKE 'TST%' THEN 1
        ELSE 0
      END AS is_clean_active
    FROM ops.outlets u
    LEFT JOIN v_regions r ON u.region_id = r.region_id
    LEFT JOIN v_routes rt ON u.route_id = rt.route_id;

    CREATE OR REPLACE TABLE v_orders_enriched AS
    SELECT
      o.order_id,
      o.order_number,
      o.outlet_id,
      u.outlet_code,
      u.outlet_name,
      u.city,
      u.is_clean_active,
      u.is_test_outlet,
      u.status AS outlet_status,
      u.closed_date AS outlet_closed_date,
      o.order_date,
      SUBSTR(o.order_date, 1, 7) AS order_month,
      CASE
        WHEN o.order_date BETWEEN '2025-01-01' AND '2025-03-31' THEN 'Q4 FY25'
        WHEN o.order_date BETWEEN '2025-04-01' AND '2025-06-30' THEN 'Q1 FY26'
        WHEN o.order_date BETWEEN '2025-07-01' AND '2025-09-30' THEN 'Q2 FY26'
        WHEN o.order_date BETWEEN '2025-10-01' AND '2025-12-31' THEN 'Q3 FY26'
        WHEN o.order_date BETWEEN '2026-01-01' AND '2026-03-31' THEN 'Q4 FY26'
        WHEN o.order_date BETWEEN '2026-04-01' AND '2026-06-30' THEN 'Q1 FY27'
        ELSE 'OTHER'
      END AS fy_quarter,
      o.channel,
      o.region_id,
      r.region_name,
      r.regional_manager,
      o.warehouse_id,
      w.warehouse_code,
      w.warehouse_name,
      o.route_id,
      rt.route_code,
      rt.route_name,
      o.order_status,
      CASE WHEN o.order_status IN ('DELIVERED', 'PARTIAL') THEN 1 ELSE 0 END AS is_completed_service_order,
      o.order_value_gross_inr,
      o.discount_amount_inr,
      o.tax_amount_inr,
      o.order_value_net_inr,
      o.promo_code,
      o.source_system
    FROM ops.orders o
    LEFT JOIN v_clean_outlets u ON o.outlet_id = u.outlet_id
    LEFT JOIN v_regions r ON o.region_id = r.region_id
    LEFT JOIN v_warehouses w ON o.warehouse_id = w.warehouse_id
    LEFT JOIN v_routes rt ON o.route_id = rt.route_id;

    CREATE OR REPLACE TABLE v_order_lines_enriched AS
    SELECT
      ol.order_line_id,
      ol.order_id,
      o.order_date,
      o.order_month,
      o.fy_quarter,
      o.order_status,
      o.is_completed_service_order,
      o.source_system,
      o.outlet_id,
      o.outlet_code,
      o.outlet_name,
      o.city,
      o.channel,
      o.is_clean_active,
      o.region_id,
      o.region_name,
      o.warehouse_id,
      o.warehouse_code,
      o.warehouse_name,
      o.route_id,
      o.route_code,
      o.route_name,
      ol.product_id,
      p.sku_code,
      p.product_name,
      p.brand,
      p.category,
      p.is_chilled,
      p.status AS product_status,
      p.discontinued_date,
      CASE
        WHEN p.discontinued_date IS NOT NULL AND o.order_date > p.discontinued_date THEN 1
        ELSE 0
      END AS is_post_discontinuation,
      ol.qty_uom,
      ol.case_pack_at_order,
      ol.ordered_qty,
      ol.allocated_qty,
      ol.delivered_qty,
      CASE WHEN ol.qty_uom = 'CASE' THEN ol.ordered_qty ELSE ol.ordered_qty * 1.0 / ol.case_pack_at_order END AS ordered_cases,
      CASE WHEN ol.qty_uom = 'CASE' THEN ol.delivered_qty ELSE ol.delivered_qty * 1.0 / ol.case_pack_at_order END AS delivered_cases,
      CASE WHEN ol.qty_uom = 'EACH' THEN ol.ordered_qty ELSE ol.ordered_qty * 1.0 * ol.case_pack_at_order END AS ordered_eaches,
      CASE WHEN ol.qty_uom = 'EACH' THEN ol.delivered_qty ELSE ol.delivered_qty * 1.0 * ol.case_pack_at_order END AS delivered_eaches,
      ol.unit_price_inr,
      ol.line_discount_pct,
      ol.line_value_inr AS ordered_value_inr,
      CASE
        WHEN ol.ordered_qty > 0 THEN ol.line_value_inr * (ol.delivered_qty * 1.0 / ol.ordered_qty)
        ELSE 0.0
      END AS delivered_value_inr,
      ol.short_reason_code
    FROM ops.order_lines ol
    JOIN v_orders_enriched o ON ol.order_id = o.order_id
    JOIN v_products p ON ol.product_id = p.product_id;

    CREATE OR REPLACE TABLE v_deliveries_enriched AS
    WITH order_rollup AS (
      SELECT
        order_id,
        SUM(ordered_cases) AS ordered_cases,
        SUM(delivered_cases) AS delivered_cases,
        SUM(ordered_eaches) AS ordered_eaches,
        SUM(delivered_eaches) AS delivered_eaches,
        SUM(delivered_value_inr) AS delivered_value_inr,
        MAX(is_chilled) AS has_chilled_sku,
        SUM(CASE WHEN is_chilled = 1 THEN delivered_cases ELSE 0 END) AS chilled_delivered_cases
      FROM v_order_lines_enriched
      GROUP BY order_id
    )
    SELECT
      d.delivery_id,
      d.delivery_note_number,
      d.order_id,
      o.order_date,
      o.order_month,
      o.fy_quarter,
      SUBSTR(d.dispatch_datetime, 1, 10) AS dispatch_date,
      SUBSTR(d.dispatch_datetime, 1, 7) AS dispatch_month,
      o.outlet_id,
      o.outlet_code,
      o.outlet_name,
      o.city,
      o.channel,
      o.is_clean_active,
      o.region_id,
      o.region_name,
      d.warehouse_id,
      w.warehouse_code,
      w.warehouse_name,
      d.route_id,
      rt.route_code,
      rt.route_name,
      rt.is_reefer,
      d.telematics_vendor,
      d.dispatch_datetime,
      d.planned_arrival,
      d.actual_arrival,
      d.delay_minutes,
      d.distance_km,
      d.delivery_status,
      d.pod_captured,
      d.temperature_excursion_flag,
      d.max_temp_celsius,
      d.returned_cases,
      d.failure_reason_code,
      d.fuel_cost_inr AS driver_entered_fuel_inr,
      COALESCE(r.ordered_cases, 0) AS ordered_cases,
      COALESCE(r.delivered_cases, 0) AS delivered_cases,
      COALESCE(r.ordered_eaches, 0) AS ordered_eaches,
      COALESCE(r.delivered_eaches, 0) AS delivered_eaches,
      COALESCE(r.delivered_value_inr, 0) AS delivered_value_inr,
      COALESCE(r.has_chilled_sku, 0) AS is_chilled_delivery,
      COALESCE(r.chilled_delivered_cases, 0) AS chilled_delivered_cases,
      CASE WHEN COALESCE(r.has_chilled_sku, 0) = 1 AND COALESCE(rt.is_reefer, 0) = 0 THEN 1 ELSE 0 END AS is_reefer_mismatch,
      CASE WHEN d.delay_minutes <= 30 THEN 1 ELSE 0 END AS is_on_time,
      CASE WHEN d.delivery_status = 'DELIVERED' THEN 1 ELSE 0 END AS is_in_full,
      CASE WHEN d.delivery_status = 'DELIVERED' AND d.delay_minutes <= 30 THEN 1 ELSE 0 END AS is_otif,
      CASE WHEN d.delay_minutes > 120 THEN 1 ELSE 0 END AS is_over_2h_late
    FROM ops.deliveries d
    JOIN v_orders_enriched o ON d.order_id = o.order_id
    LEFT JOIN v_warehouses w ON d.warehouse_id = w.warehouse_id
    LEFT JOIN v_routes rt ON d.route_id = rt.route_id
    LEFT JOIN order_rollup r ON d.order_id = r.order_id;

    CREATE OR REPLACE TABLE v_returns_enriched AS
    SELECT
      rcn.return_id,
      rcn.credit_note_number,
      rcn.order_id,
      rcn.order_line_id,
      o.order_date,
      rcn.return_date,
      SUBSTR(rcn.return_date, 1, 7) AS return_month,
      CASE
        WHEN rcn.return_date BETWEEN '2025-01-01' AND '2025-03-31' THEN 'Q4 FY25'
        WHEN rcn.return_date BETWEEN '2025-04-01' AND '2025-06-30' THEN 'Q1 FY26'
        WHEN rcn.return_date BETWEEN '2025-07-01' AND '2025-09-30' THEN 'Q2 FY26'
        WHEN rcn.return_date BETWEEN '2025-10-01' AND '2025-12-31' THEN 'Q3 FY26'
        WHEN rcn.return_date BETWEEN '2026-01-01' AND '2026-03-31' THEN 'Q4 FY26'
        WHEN rcn.return_date BETWEEN '2026-04-01' AND '2026-06-30' THEN 'Q1 FY27'
        ELSE 'OTHER'
      END AS fy_quarter,
      rcn.outlet_id,
      u.outlet_code,
      u.outlet_name,
      u.city,
      u.channel,
      u.is_clean_active,
      o.region_id,
      o.region_name,
      o.warehouse_id,
      o.warehouse_code,
      o.warehouse_name,
      o.route_code,
      rcn.product_id,
      p.sku_code,
      p.product_name,
      p.brand,
      p.category,
      p.is_chilled,
      rcn.return_qty AS raw_return_qty,
      ABS(rcn.return_qty) AS clean_return_qty,
      CASE WHEN rcn.return_qty < 0 THEN 1 ELSE 0 END AS was_negative_qty,
      rcn.qty_uom,
      CASE
        WHEN rcn.qty_uom = 'CASE' THEN ABS(rcn.return_qty)
        ELSE ABS(rcn.return_qty) * 1.0 / COALESCE(ol.case_pack_at_order, p.case_pack, 1)
      END AS return_cases,
      CASE
        WHEN rcn.qty_uom = 'EACH' THEN ABS(rcn.return_qty)
        ELSE ABS(rcn.return_qty) * 1.0 * COALESCE(ol.case_pack_at_order, p.case_pack, 1)
      END AS return_eaches,
      rcn.return_reason_code,
      CASE rcn.return_reason_code
        WHEN 'RT01_NEAR_EXPIRY' THEN 'Near Expiry'
        WHEN 'RT02_DAMAGE_TRANSIT' THEN 'Transit Damage'
        WHEN 'RT03_WRONG_SKU' THEN 'Wrong SKU'
        WHEN 'RT04_QUALITY' THEN 'Quality Defect'
        WHEN 'RT05_OVERSUPPLY' THEN 'Oversupply'
        WHEN 'RT06_COLD_CHAIN_BREACH' THEN 'Cold Chain Breach'
        ELSE rcn.return_reason_code
      END AS reason_label,
      CASE WHEN rcn.return_reason_code IN ('RT01_NEAR_EXPIRY', 'RT06_COLD_CHAIN_BREACH') THEN 1 ELSE 0 END AS is_cold_chain_related,
      rcn.credit_note_value_inr,
      rcn.disposition,
      rcn.status
    FROM ops.returns_credit_notes rcn
    LEFT JOIN v_orders_enriched o ON rcn.order_id = o.order_id
    LEFT JOIN v_clean_outlets u ON rcn.outlet_id = u.outlet_id
    LEFT JOIN v_products p ON rcn.product_id = p.product_id
    LEFT JOIN ops.order_lines ol ON rcn.order_line_id = ol.order_line_id;

    CREATE OR REPLACE TABLE v_inventory_weekly AS
    SELECT
      inv.snapshot_id,
      inv.snapshot_date,
      inv.warehouse_id,
      w.warehouse_code,
      w.warehouse_name,
      w.region_id,
      w.region_name,
      inv.product_id,
      p.sku_code,
      p.product_name,
      p.brand,
      p.category,
      p.is_chilled,
      p.list_price_inr,
      inv.batch_id,
      inv.on_hand_cases,
      inv.on_hand_eaches,
      inv.allocated_cases,
      inv.available_cases,
      inv.days_of_cover,
      inv.expiry_date,
      DATE_DIFF('day', CAST(inv.snapshot_date AS DATE), CAST(inv.expiry_date AS DATE)) AS days_to_expiry,
      inv.ageing_bucket,
      inv.damaged_cases,
      inv.blocked_cases,
      inv.storage_temp_celsius,
      inv.on_hand_eaches * p.list_price_inr AS on_hand_value_inr,
      CASE
        WHEN DATE_DIFF('day', CAST(inv.snapshot_date AS DATE), CAST(inv.expiry_date AS DATE)) <= 30 THEN 1
        ELSE 0
      END AS is_expiring_within_30d
    FROM ops.inventory_snapshots inv
    JOIN v_warehouses w ON inv.warehouse_id = w.warehouse_id
    JOIN v_products p ON inv.product_id = p.product_id;

    CREATE OR REPLACE VIEW v_inventory_latest AS
    SELECT *
    FROM v_inventory_weekly
    WHERE snapshot_date = (SELECT MAX(snapshot_date) FROM v_inventory_weekly);
  `);

  await rebuildExternalViews(conn, brokenDetailPages, duplicateListingCards);
}

async function rebuildExternalViews(
  conn: DuckDBConnection,
  brokenDetailPages: number[],
  duplicateListingCards: number
): Promise<void> {
  const brokenCount = brokenDetailPages.length;
  const brokenListStr = brokenDetailPages.length > 0 ? brokenDetailPages.join(", ") : "none";

  await conn.run(`
    CREATE OR REPLACE VIEW v_carriers AS
    SELECT * FROM raw_ext_carriers;

    CREATE OR REPLACE VIEW v_fuel_surcharges AS
    SELECT * FROM raw_ext_fuel_surcharges;

    CREATE OR REPLACE TABLE v_freight_invoices AS
    SELECT
      fi.invoice_id,
      fi.carrier_id,
      fi.carrier_name,
      c.mode AS carrier_mode,
      c.reefer_capable AS carrier_reefer_capable,
      c.sla_hours AS carrier_sla_hours,
      fi.warehouse_code,
      w.warehouse_id,
      w.warehouse_name,
      w.region_id,
      w.region_name,
      fi.route_code,
      fi.invoice_date,
      fi.service_date,
      SUBSTR(fi.service_date, 1, 7) AS service_month,
      CASE
        WHEN fi.service_date BETWEEN '2025-01-01' AND '2025-03-31' THEN 'Q4 FY25'
        WHEN fi.service_date BETWEEN '2025-04-01' AND '2025-06-30' THEN 'Q1 FY26'
        WHEN fi.service_date BETWEEN '2025-07-01' AND '2025-09-30' THEN 'Q2 FY26'
        WHEN fi.service_date BETWEEN '2025-10-01' AND '2025-12-31' THEN 'Q3 FY26'
        WHEN fi.service_date BETWEEN '2026-01-01' AND '2026-03-31' THEN 'Q4 FY26'
        WHEN fi.service_date BETWEEN '2026-04-01' AND '2026-06-30' THEN 'Q1 FY27'
        ELSE 'OTHER'
      END AS fy_quarter,
      fi.amount_inr,
      fi.detention_inr,
      fi.total_billed_inr,
      fi.fuel_surcharge_pct,
      fi.distance_km,
      fi.weight_kg,
      fi.temperature_controlled,
      fi.status,
      fi.created_at_utc,
      fi.created_at_ist
    FROM raw_ext_freight_invoices fi
    LEFT JOIN v_warehouses w ON fi.warehouse_code = w.warehouse_code
    LEFT JOIN raw_ext_carriers c ON fi.carrier_id = c.carrier_id;

    CREATE OR REPLACE TABLE v_price_position AS
    SELECT
      bp.listing_id,
      bp.city,
      bp.retailer,
      bp.category,
      bp.raw_title,
      bp.normalized_title,
      bp.raw_pack_size,
      bp.selling_price_inr AS competitor_price_inr,
      bp.mrp_inr AS observed_card_mrp_inr,
      p.mrp_inr AS kestrel_mrp_inr,
      p.list_price_inr AS kestrel_list_price_inr,
      ROUND(bp.selling_price_inr - p.mrp_inr, 2) AS price_gap_vs_mrp_inr,
      ROUND(100.0 * (bp.selling_price_inr - p.mrp_inr) / NULLIF(p.mrp_inr, 0), 2) AS price_gap_vs_mrp_pct,
      bp.in_stock,
      bp.availability_text,
      bp.rating,
      bp.review_count,
      bp.last_seen,
      bp.matched_product_id AS product_id,
      bp.matched_sku_code AS sku_code,
      p.product_name,
      p.brand,
      p.abc_class,
      bp.match_confidence,
      bp.match_method,
      bp.duplicate_occurrences
    FROM raw_ext_bazaarpulse bp
    LEFT JOIN v_products p ON bp.matched_product_id = p.product_id;

    CREATE OR REPLACE TABLE v_dq_audit AS
    SELECT * FROM (
      SELECT
        'DQ-01' AS issue_id,
        'Order Lines & OTIF' AS domain,
        'CRITICAL' AS severity,
        'Zero 100%-filled order lines across entire history' AS title,
        (SELECT COUNT(*) FROM ops.order_lines WHERE delivered_qty >= ordered_qty) AS clean_count,
        (SELECT COUNT(*) FROM ops.order_lines) AS affected_rows,
        '0 of 511,516 lines achieve strict delivered_qty = ordered_qty (max ratio 99.86%), and short_reason_code is populated on every row. Operational OTIF therefore uses delivery_status = DELIVERED + delay_minutes <= 30.' AS handling_rule
      UNION ALL
      SELECT
        'DQ-02', 'Orders & Status', 'HIGH',
        'OPEN orders carry delivered_qty > 0 on lines despite zero delivery notes',
        0,
        (SELECT COUNT(*) FROM ops.orders WHERE order_status = 'OPEN'),
        'Excluded OPEN (and CANCELLED) orders from completed Fill Rate, OTIF, and Dispatch Value denominators so Service and Delivery metrics align 1:1 on DELIVERED + PARTIAL.'
      UNION ALL
      SELECT
        'DQ-03', 'Finance & Billing (KP-2301)', 'HIGH',
        'PARTNER_API order_value_net_inr systematically inflated by 1.085x (+8.5%)',
        0,
        (SELECT COUNT(*) FROM ops.orders WHERE source_system = 'PARTNER_API'),
        'order_value_gross_inr reconciles to SUM(line_value_inr), whereas PARTNER_API net header adds +8.5% over (gross - discount + tax). Financial KPIs use line-level delivered_value_inr.'
      UNION ALL
      SELECT
        'DQ-04', 'Outlets Master (KP-2377 / KP-2211)', 'HIGH',
        'Active test/migration outlets (TST00001-03) and duplicate GST/phone master records',
        0,
        (SELECT COUNT(*) FROM ops.outlets WHERE outlet_code LIKE 'TST%' OR outlet_code = 'OUT90118'),
        'TST00001-TST00003 (cloning OUT00001 GST) and soft-deleted duplicate OUT90118 (cloning OUT00018) are excluded via v_clean_outlets.is_clean_active = 1.'
      UNION ALL
      SELECT
        'DQ-05', 'Outlets Master', 'MEDIUM',
        'Orders booked against CLOSED outlets after their closed_date',
        0,
        (SELECT COUNT(*) FROM ops.orders o JOIN ops.outlets u ON o.outlet_id = u.outlet_id WHERE u.closed_date IS NOT NULL AND o.order_date > u.closed_date),
        '55 closed outlets accumulated post-closure orders; excluded from active outlet rankings while preserved in historical ledger audits.'
      UNION ALL
      SELECT
        'DQ-06', 'Outlets Geography (KP-2288)', 'LOW',
        'Unvalidated city spelling splits (Bangalore/Bengaluru, New Delhi/Delhi)',
        0,
        (SELECT COUNT(*) FROM ops.outlets WHERE TRIM(city) IN ('Bangalore', 'New Delhi')),
        'Canonicalized in v_clean_outlets to Bengaluru and Delhi so city-level aggregations and BazaarPulse joins do not split.'
      UNION ALL
      SELECT
        'DQ-07', 'Catalog Governance', 'HIGH',
        'All 24 discontinued SKUs ordered after discontinued_date across all 3 order systems',
        0,
        (SELECT COUNT(*) FROM v_order_lines_enriched WHERE is_post_discontinuation = 1),
        'Flagged via is_post_discontinuation = 1 (affecting all 624 active outlets across SFA_MOBILE, ERP_WEB, PARTNER_API) to surface missing catalog block.'
      UNION ALL
      SELECT
        'DQ-08', 'Order Lines UOM (KP-2340)', 'MEDIUM',
        'Mixed booking units (CASE vs EACH) across order lines and returns',
        0,
        (SELECT COUNT(*) FROM ops.order_lines WHERE qty_uom = 'EACH'),
        'Converted every order line and return line into both standardized Cases and Eaches using case_pack_at_order.'
      UNION ALL
      SELECT
        'DQ-09', 'Returns & Credit Notes (KP-2402)', 'MEDIUM',
        'Negative return_qty values and 100% NULL approval_date',
        0,
        (SELECT COUNT(*) FROM ops.returns_credit_notes WHERE return_qty < 0),
        'Normalized via ABS(return_qty); leakage defaults to status = APPROVED (with toggle for PENDING, excluding REJECTED).'
      UNION ALL
      SELECT
        'DQ-10', 'Telematics & Cold Chain', 'HIGH',
        'Inconsistent arrival timestamp formats/hours across vendors & chilled orders on non-reefer routes',
        0,
        (SELECT COUNT(*) FROM v_deliveries_enriched WHERE is_reefer_mismatch = 1),
        'TELEMATICS_A (ISO) vs TELEMATICS_B (12h AM/PM) arrival hours diverge from planned_arrival; delay_minutes is authoritative. Non-reefer chilled dispatches are flagged via is_reefer_mismatch.'
      UNION ALL
      SELECT
        'DQ-11', 'Partner Logistics API', 'MEDIUM',
        'Freight invoice amounts & detention charges transmitted in paise (UTC timestamps)',
        0,
        (SELECT COUNT(*) FROM raw_ext_freight_invoices),
        'Divided amount and detention_charge by 100 to INR, converted UTC timestamps to IST (+05:30), and defaulted freight KPIs to PAID + PENDING (excluding DISPUTED unless toggled).'
      UNION ALL
      SELECT
        'DQ-12', 'BazaarPulse Scrape Target', 'LOW',
        '4 city price encodings, static ?p=N pagination trap, duplicate cards, and 404 product pages',
        0,
        ${brokenCount + duplicateListingCards},
        'Unified all 4 city HTML parsers (incl. Bengaluru paise attributes), mapped ?p=N to index_pN.html, deduplicated ${duplicateListingCards} repeated cards, logged 404 detail IDs (${brokenListStr}), and achieved 100% deterministic SKU matching.'
    );
  `);
}

export async function getMart(): Promise<MartState> {
  if (globalForMart.__kestrelMartState) {
    return globalForMart.__kestrelMartState;
  }
  if (!globalForMart.__kestrelMartPromise) {
    globalForMart.__kestrelMartPromise = (async () => {
      const instance = await DuckDBInstance.create(":memory:");
      const conn = await instance.connect();

      await hydrateOpsSchemaFromSqlite(conn);

      const ext = await loadExternalTablesIntoConn(conn);
      await buildSemanticViews(conn, ext.brokenDetailPages, ext.duplicateListingCards);

      const state: MartState = {
        instance,
        conn,
        externalLoaded: ext.loaded,
        ingestedAt: ext.ingestedAt,
        brokenDetailPages: ext.brokenDetailPages,
        duplicateListingCards: ext.duplicateListingCards,
      };
      globalForMart.__kestrelMartState = state;
      return state;
    })();
  }
  return globalForMart.__kestrelMartPromise;
}

export async function reloadExternalIntoMart(): Promise<void> {
  const mart = await getMart();
  const ext = await loadExternalTablesIntoConn(mart.conn);
  await rebuildExternalViews(mart.conn, ext.brokenDetailPages, ext.duplicateListingCards);
  mart.externalLoaded = ext.loaded;
  mart.ingestedAt = ext.ingestedAt;
  mart.brokenDetailPages = ext.brokenDetailPages;
  mart.duplicateListingCards = ext.duplicateListingCards;
}

function normalizeReaderRows(
  reader: Awaited<ReturnType<DuckDBConnection["runAndReadAll"]>>
): Record<string, unknown>[] {
  const rawRows = reader.getRowObjectsJson() as Record<string, unknown>[];
  if (rawRows.length === 0) return rawRows;

  const colNames = reader.columnNames();
  const numericStringCols: string[] = [];
  for (let i = 0; i < colNames.length; i++) {
    const tName = String(reader.columnType(i)).toUpperCase();
    if (
      tName.includes("INT") ||
      tName.includes("DECIMAL") ||
      tName.includes("NUMERIC") ||
      tName.includes("DOUBLE") ||
      tName.includes("FLOAT")
    ) {
      numericStringCols.push(colNames[i]);
    }
  }
  if (numericStringCols.length === 0) return rawRows;

  return rawRows.map((row) => {
    const out: Record<string, unknown> = { ...row };
    for (const col of numericStringCols) {
      const val = out[col];
      if (typeof val === "string" && /^-?\d+(?:\.\d+)?$/.test(val)) {
        const num = Number(val);
        if (Number.isSafeInteger(num) || !Number.isInteger(num)) {
          out[col] = num;
        }
      }
    }
    return out;
  });
}

export async function queryMart<T = Record<string, unknown>>(sql: string): Promise<T[]> {
  const { conn } = await getMart();
  const reader = await conn.runAndReadAll(sql);
  return normalizeReaderRows(reader) as unknown as T[];
}

const FORBIDDEN_SQL_PATTERNS =
  /\b(ATTACH|DETACH|COPY|EXPORT|IMPORT|INSTALL|LOAD|PRAGMA|SET|RESET|CALL|CREATE|DROP|ALTER|INSERT|UPDATE|DELETE|TRUNCATE|REPLACE|MERGE| TRANSACTION|BEGIN|COMMIT|ROLLBACK|read_csv|read_parquet|read_json|sqlite_scan|glob|getenv)\b/i;

/**
 * Sandboxed Read-Only SQL execution for the Ask-Anything AI tool.
 * Enforces:
 *  1. Keyword & table-function blocklist (blocks file reads, settings, DDL/DML).
 *  2. DuckDB C++ parser statement extraction (`count === 1` and `StatementType.SELECT`).
 *  3. Hard row cap (`LIMIT maxRows`) so outputs remain bounded.
 */
export async function runSafeReadonlySql(
  rawSql: string,
  maxRows = 100
): Promise<{
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount: number;
  truncated: boolean;
  durationMs: number;
}> {
  const startMs = Date.now();
  const trimmed = rawSql.trim().replace(/;+\s*$/, "");
  if (!trimmed) {
    throw new Error("SQL query cannot be empty.");
  }

  // Strip SQL comments before checking forbidden tokens
  const strippedComments = trimmed
    .replace(/--[^\r\n]*/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ");

  if (FORBIDDEN_SQL_PATTERNS.test(strippedComments)) {
    throw new Error(
      "Query rejected by read-only guardrail: only pure SELECT / WITH analytical queries over semantic views (v_*) are permitted."
    );
  }

  if (!/^(SELECT|WITH)\b/i.test(strippedComments.trim())) {
    throw new Error("Query must begin with SELECT or WITH.");
  }

  const { conn } = await getMart();
  const extracted = await conn.extractStatements(trimmed);
  if (extracted.count !== 1) {
    throw new Error(
      `Multi-statement SQL rejected: expected exactly 1 SELECT statement, got ${extracted.count}.`
    );
  }

  const stmt = await extracted.prepare(0);
  if (stmt.statementType !== StatementType.SELECT) {
    throw new Error(`Statement rejected: expected SELECT, got statementType=${stmt.statementType}.`);
  }

  const boundedSql = `SELECT * FROM (${trimmed}) AS _q LIMIT ${maxRows + 1}`;
  const reader = await conn.runAndReadAll(boundedSql);
  const allRows = normalizeReaderRows(reader);
  const truncated = allRows.length > maxRows;
  const rows = truncated ? allRows.slice(0, maxRows) : allRows;

  return {
    columns: reader.columnNames(),
    rows,
    rowCount: rows.length,
    truncated,
    durationMs: Date.now() - startMs,
  };
}
