import { formatAmount } from "./money";
import { formatBs, formatBsDateTime } from "./nepaliDate";
import { formatQuantity } from "./quantity";

/**
 * What a report is filtered by:
 * range of days, one day, a BS month, a BS year, one customer over a range, or nothing.
 */
export type ReportPeriod = "range" | "today" | "day" | "month" | "year" | "customer" | "now";

export const REPORT_GROUPS = ["Sales", "Expenses", "Financial", "Customers", "Stock", "Control"] as const;

export const REPORTS = [
  { slug: "daily-sales", group: "Sales", period: "today", title: "Daily sales", description: "Every bill and return" },
  { slug: "date-range-sales", group: "Sales", period: "range", title: "Sales by day", description: "Daily totals with payment split" },
  { slug: "product-sales", group: "Sales", period: "range", title: "Sales by product", description: "Quantity, prices and revenue" },
  { slug: "cashier-sales", group: "Sales", period: "range", title: "Sales by cashier", description: "What each person sold and collected" },
  { slug: "price-variation", group: "Sales", period: "range", title: "Price changes", description: "Items sold away from the default price" },
  { slug: "daily-expenses", group: "Expenses", period: "today", title: "Daily expenses", description: "Every expense recorded" },
  { slug: "category-expenses", group: "Expenses", period: "range", title: "Expenses by category", description: "Totals and share of each category" },
  { slug: "monthly-financial", group: "Financial", period: "month", title: "Monthly summary", description: "Day by day for a Nepali month" },
  { slug: "yearly-financial", group: "Financial", period: "year", title: "Yearly summary", description: "Month by month for a Nepali year" },
  { slug: "payment-methods", group: "Financial", period: "range", title: "Cash, QR and bank", description: "Money in and out of each account" },
  { slug: "customer-credit", group: "Customers", period: "range", title: "Customer credit", description: "Credit given and repaid" },
  { slug: "customer-ledger", group: "Customers", period: "customer", title: "Customer ledger", description: "One customer's account" },
  { slug: "outstanding-dues", group: "Customers", period: "now", title: "Outstanding dues", description: "Who owes, highest first" },
  { slug: "inventory", group: "Stock", period: "now", title: "Inventory", description: "Current stock of every product" },
  { slug: "stock-movements", group: "Stock", period: "range", title: "Stock movements", description: "Every change to stock" },
  { slug: "low-stock", group: "Stock", period: "now", title: "Low stock", description: "Products to restock" },
  { slug: "daybook-closing", group: "Control", period: "day", title: "Daybook closing sheet", description: "The formal sheet for one day" },
  { slug: "cash-reconciliation", group: "Control", period: "range", title: "Cash reconciliation", description: "Expected against counted cash" },
  { slug: "audit-activity", group: "Control", period: "range", title: "Audit activity", description: "Who did what, and when" },
] as const satisfies readonly {
  slug: string;
  group: (typeof REPORT_GROUPS)[number];
  period: ReportPeriod;
  title: string;
  description: string;
}[];

export type ReportMeta = (typeof REPORTS)[number];
export type ReportSlug = ReportMeta["slug"];

export const findReport = (slug: string) => REPORTS.find((report) => report.slug === slug);

export const EXPORT_FORMATS = ["pdf", "xlsx"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

/** Money is paisa, quantities are thousandths, dates are AD business dates. */
export type CellType = "text" | "money" | "quantity" | "number" | "percent" | "date" | "datetime";
export type Cell = string | number | null;
export type ReportRow = Record<string, Cell>;

export interface ReportColumn {
  key: string;
  label: string;
  type: CellType;
  total?: boolean;
}

export interface ReportSection {
  title?: string;
  columns: ReportColumn[];
  rows: ReportRow[];
  totals?: ReportRow;
}

export interface ReportData {
  title: string;
  period: string;
  sections: ReportSection[];
}

export const isNumericCell = (type: CellType) =>
  type === "money" || type === "quantity" || type === "number" || type === "percent";

export function formatCell(value: Cell | undefined, type: CellType): string {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "string") {
    // A totals row puts its label in the first column, whatever that column holds
    if (!/^\d{4}-/.test(value)) return value;
    if (type === "date") return formatBs(value);
    if (type === "datetime") return formatBsDateTime(value);
    return value;
  }
  if (type === "money") return formatAmount(value);
  if (type === "quantity") return formatQuantity(value);
  if (type === "percent") return `${value.toFixed(1)}%`;
  return String(value);
}

export const AMOUNT_NOTE = "Amounts in NPR";
