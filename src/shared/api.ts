export const API = {
  users: "/api/users",
  products: "/api/products",
  movements: "/api/inventory/movements",
  daybooks: "/api/daybooks",
  cashMovements: "/api/cash-movements",
  calendar: "/api/calendar",
  settings: "/api/settings",
  sales: "/api/sales",
  customers: "/api/customers",
  expenses: "/api/expenses",
  repayments: "/api/repayments",
  returns: "/api/returns",
  categories: "/api/expense-categories",
  reports: "/api/reports",
  audit: "/api/audit-logs",
} as const;

export type ListParams = Record<string, string | number | boolean>;

/** Builds the SWR key, so server-prefetched data and client requests always match. */
export function listKey(url: string, params: ListParams) {
  const entries = Object.entries(params).map(([key, value]) => [key, String(value)]);
  return `${url}?${new URLSearchParams(entries)}`;
}
