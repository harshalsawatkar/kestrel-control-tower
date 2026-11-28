import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import {
  faLayerGroup,
  faTruckFast,
  faSnowflake,
  faIndianRupeeSign,
  faTag,
} from "@fortawesome/free-solid-svg-icons";
import type { DashboardData } from "@/lib/analytics";
import type { ProviderStatus } from "@/lib/ai/model";
import type { PermissionKey } from "@/lib/auth/types";

export type ActiveLensTab = "OVERVIEW" | "SERVICE" | "COLD_CHAIN" | "MONEY" | "PRICE";

export interface LensNavConfig {
  id: ActiveLensTab;
  label: string;
  description: string;
  icon: IconDefinition;
  requiredPermission?: PermissionKey;
}

export const LENS_NAVIGATION_ITEMS: LensNavConfig[] = [
  {
    id: "OVERVIEW",
    label: "Command Center",
    description: "Executive 6 KPIs & 2x2 immediate worst performers",
    icon: faLayerGroup,
  },
  {
    id: "SERVICE",
    label: "1. Service & Catalog",
    description: "Fill rate, short reasons, transit delays & discontinued SKUs",
    icon: faTruckFast,
  },
  {
    id: "COLD_CHAIN",
    label: "2. Cold Chain & Expiry",
    description: "Temperature excursions, reefer mismatches & ageing batches",
    icon: faSnowflake,
  },
  {
    id: "MONEY",
    label: "3. Money & Carriers",
    description: "Partner API freight bills, disputed charges & return leakage",
    icon: faIndianRupeeSign,
    requiredPermission: "view_financial_leakage",
  },
  {
    id: "PRICE",
    label: "4. Shelf Price (BazaarPulse)",
    description: "Competitive shelf discount gaps across 4 monitored cities",
    icon: faTag,
    requiredPermission: "view_competitor_pricing",
  },
];

export type DashboardPayload = DashboardData & {
  aiStatus?: ProviderStatus;
};

export interface RegionMetaRow {
  region_id: number;
  region_code: string;
  region_name: string;
  regional_manager: string;
  hq_city: string;
}

export interface DqAuditRow {
  issue_id: string;
  domain: string;
  severity: string;
  title: string;
  clean_count: number;
  affected_rows: number;
  handling_rule: string;
}
