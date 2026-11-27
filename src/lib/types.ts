export type UnitMode = "CASE" | "EACH";

export type PeriodKey =
  | "Q1_FY27"      // Apr 2026 - Jun 2026 (Default: Board Q1 front-page ask)
  | "LAST_MONTH"   // Jun 2026
  | "Q4_FY26"      // Jan 2026 - Mar 2026
  | "LAST_6M"      // Jan 2026 - Jun 2026
  | "FY26"         // Apr 2025 - Mar 2026
  | "ALL_18M";     // Jan 2025 - Jun 2026

export interface GlobalFilters {
  period: PeriodKey;
  region: string; // "ALL" | "West" | "South" | "North" | "East" | "Central"
  unit: UnitMode;
  includePendingReturns?: boolean;
  includeDisputedFreight?: boolean;
  includeOutOfStockPrices?: boolean;
}

export interface PeriodRange {
  key: PeriodKey;
  label: string;
  startDate: string;
  endDate: string;
  prevStartDate: string;
  prevEndDate: string;
  prevLabel: string;
}

export const PERIOD_RANGES: Record<PeriodKey, PeriodRange> = {
  Q1_FY27: {
    key: "Q1_FY27",
    label: "Q1 FY27 (Apr–Jun 2026)",
    startDate: "2026-04-01",
    endDate: "2026-06-30",
    prevStartDate: "2026-01-01",
    prevEndDate: "2026-03-31",
    prevLabel: "Q4 FY26 (Jan–Mar 2026)",
  },
  LAST_MONTH: {
    key: "LAST_MONTH",
    label: "Last Month (Jun 2026)",
    startDate: "2026-06-01",
    endDate: "2026-06-30",
    prevStartDate: "2026-05-01",
    prevEndDate: "2026-05-31",
    prevLabel: "May 2026",
  },
  Q4_FY26: {
    key: "Q4_FY26",
    label: "Q4 FY26 (Jan–Mar 2026)",
    startDate: "2026-01-01",
    endDate: "2026-03-31",
    prevStartDate: "2025-10-01",
    prevEndDate: "2025-12-31",
    prevLabel: "Q3 FY26 (Oct–Dec 2025)",
  },
  LAST_6M: {
    key: "LAST_6M",
    label: "H1 CY26 (Jan–Jun 2026)",
    startDate: "2026-01-01",
    endDate: "2026-06-30",
    prevStartDate: "2025-07-01",
    prevEndDate: "2025-12-31",
    prevLabel: "H2 CY25 (Jul–Dec 2025)",
  },
  FY26: {
    key: "FY26",
    label: "FY26 Full Year (Apr 25–Mar 26)",
    startDate: "2025-04-01",
    endDate: "2026-03-31",
    prevStartDate: "2025-01-01",
    prevEndDate: "2025-03-31",
    prevLabel: "Q4 FY25",
  },
  ALL_18M: {
    key: "ALL_18M",
    label: "All History (Jan 25–Jun 26)",
    startDate: "2025-01-01",
    endDate: "2026-06-30",
    prevStartDate: "2025-01-01",
    prevEndDate: "2025-06-30",
    prevLabel: "H1 CY25",
  },
};

export interface PartnerCarrier {
  carrier_id: string;
  name: string;
  mode: string;
  reefer_capable: boolean;
  sla_hours: number;
  regions: string[];
}

export interface PartnerInvoice {
  invoice_id: string;
  carrier_id: string;
  carrier_name: string;
  warehouse_code: string;
  route_code: string;
  invoice_date: string;
  service_date: string;
  amount_paise: number;
  amount_inr: number;
  detention_paise: number;
  detention_inr: number;
  total_billed_inr: number;
  currency: string;
  fuel_surcharge_pct: number;
  distance_km: number;
  weight_kg: number;
  temperature_controlled: boolean;
  status: string;
  created_at_utc: string;
  created_at_ist: string;
}

export interface FuelSurchargeRecord {
  month: string;
  surcharge_pct: number;
  diesel_index: number;
  source: string;
}

export interface BazaarPulseListing {
  listing_id: number;
  city: string;
  raw_title: string;
  normalized_title: string;
  retailer: string;
  raw_pack_size: string;
  category: string;
  selling_price_inr: number;
  mrp_inr: number;
  in_stock: boolean;
  availability_text: string;
  rating: number | null;
  review_count: number | null;
  last_seen: string;
  source_page: string;
  matched_product_id: number | null;
  matched_sku_code: string | null;
  match_confidence: number;
  match_method: string;
  duplicate_occurrences: number;
}
