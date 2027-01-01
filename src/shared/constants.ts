export const APP_NAME = "Tamor Counter";

export const ROLES = ["ADMIN", "CASHIER"] as const;
export type Role = (typeof ROLES)[number];

export const HOME_BY_ROLE: Record<Role, string> = {
  ADMIN: "/dashboard",
  CASHIER: "/counter",
};

export const PAGE_SIZE = 20;
export const TIMEZONE = "Asia/Kathmandu";
