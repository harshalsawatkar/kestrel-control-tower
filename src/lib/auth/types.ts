export type UserRole =
  | "SUPER_ADMIN"
  | "COMMERCIAL_LEAD"
  | "REGIONAL_MANAGER"
  | "DEPOT_SUPERVISOR"
  | "OPERATIONS_ANALYST";

export type PermissionKey =
  | "view_all_regions"
  | "view_financial_leakage"
  | "view_competitor_pricing"
  | "access_ai_copilot"
  | "access_raw_sql"
  | "manage_permissions";

export interface RolePermissions {
  view_all_regions: boolean;
  view_financial_leakage: boolean;
  view_competitor_pricing: boolean;
  access_ai_copilot: boolean;
  access_raw_sql: boolean;
  manage_permissions: boolean;
}

export interface UserPersona {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  department: string;
  avatarInitials: string;
  avatarBgColor: string;
  assignedRegion?: string;
  assignedWarehouse?: string;
  preferredUnit?: "cases" | "eaches";
}

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, RolePermissions> = {
  SUPER_ADMIN: {
    view_all_regions: true,
    view_financial_leakage: true,
    view_competitor_pricing: true,
    access_ai_copilot: true,
    access_raw_sql: true,
    manage_permissions: true,
  },
  COMMERCIAL_LEAD: {
    view_all_regions: true,
    view_financial_leakage: false,
    view_competitor_pricing: true,
    access_ai_copilot: true,
    access_raw_sql: false,
    manage_permissions: false,
  },
  REGIONAL_MANAGER: {
    view_all_regions: false,
    view_financial_leakage: false,
    view_competitor_pricing: true,
    access_ai_copilot: true,
    access_raw_sql: false,
    manage_permissions: false,
  },
  DEPOT_SUPERVISOR: {
    view_all_regions: false,
    view_financial_leakage: false,
    view_competitor_pricing: false,
    access_ai_copilot: true,
    access_raw_sql: false,
    manage_permissions: false,
  },
  OPERATIONS_ANALYST: {
    view_all_regions: false,
    view_financial_leakage: false,
    view_competitor_pricing: false,
    access_ai_copilot: false,
    access_raw_sql: false,
    manage_permissions: false,
  },
};

export const PRESEEDED_PERSONAS: UserPersona[] = [
  {
    id: "divya",
    name: "Divya Raghavan",
    email: "divya.raghavan@kestrelprovisions.com",
    role: "SUPER_ADMIN",
    title: "Head of Supply Chain Operations",
    department: "Executive Logistics",
    avatarInitials: "DR",
    avatarBgColor: "#1a73e8", // Google Blue
    preferredUnit: "cases",
  },
  {
    id: "rakesh",
    name: "Rakesh Menon",
    email: "rakesh.menon@kestrelprovisions.com",
    role: "COMMERCIAL_LEAD",
    title: "National Sales Manager",
    department: "Commercial & Modern Trade",
    avatarInitials: "RM",
    avatarBgColor: "#e37400", // Google Amber
    preferredUnit: "eaches",
  },
  {
    id: "sanjay",
    name: "Sanjay Sharma",
    email: "sanjay.west@kestrelprovisions.com",
    role: "REGIONAL_MANAGER",
    title: "Regional Manager — West",
    department: "Field Distribution",
    avatarInitials: "SS",
    avatarBgColor: "#1e8e3e", // Google Green
    assignedRegion: "West",
    preferredUnit: "cases",
  },
  {
    id: "priya",
    name: "Priya Nair",
    email: "priya.south@kestrelprovisions.com",
    role: "REGIONAL_MANAGER",
    title: "Regional Manager — South",
    department: "Field Distribution",
    avatarInitials: "PN",
    avatarBgColor: "#9334ea", // Purple
    assignedRegion: "South",
    preferredUnit: "cases",
  },
  {
    id: "arun",
    name: "Arun Mehta",
    email: "arun.mehta@kestrelprovisions.com",
    role: "DEPOT_SUPERVISOR",
    title: "Depot Supervisor — Bhiwandi Central DC",
    department: "Warehouse & Cold Chain",
    avatarInitials: "AM",
    avatarBgColor: "#d93025", // Google Red
    assignedRegion: "West",
    assignedWarehouse: "Bhiwandi Central DC",
    preferredUnit: "cases",
  },
];
