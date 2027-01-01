import { formatAmount } from "./money";
import { formatBsDateTime } from "./nepaliDate";
import { formatQuantity } from "./quantity";

export const AUDIT_ENTITIES = [
  "Sale",
  "Expense",
  "CashMovement",
  "Daybook",
  "Customer",
  "Product",
  "StockMovement",
  "ExpenseCategory",
  "User",
  "CalendarDay",
  "SystemSettings",
] as const;
export type AuditEntity = (typeof AUDIT_ENTITIES)[number];

const words = (text: string) =>
  text
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .toLowerCase();

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const auditLabel = (value: string) => capitalized(words(value));

export interface FieldChange {
  field: string;
  before: string;
  after: string;
}

// Only these hold codes; anything else may be text a person typed and is shown as it is
const CODE_KEYS = new Set(["status", "role", "movementType", "paymentMethod", "dayType"]);

type Flat = Map<string, { key: string; value: unknown }>;

/** Turns nested records and lists into one level, keyed by a readable path. */
function flatten(value: unknown, path: string[] = [], key = "", into: Flat = new Map()): Flat {
  if (value !== null && typeof value === "object") {
    for (const [name, child] of Object.entries(value)) {
      const isIndex = Array.isArray(value);
      const label = isIndex ? String(Number(name) + 1) : words(name.replace(/(Paisa|Milli)$/, ""));
      flatten(child, [...path, label], isIndex ? key : name, into);
    }
  } else if (path.length) {
    into.set(capitalized(path.join(" ")), { key, value });
  }
  return into;
}

function display(entry: { key: string; value: unknown } | undefined) {
  if (!entry || entry.value === null || entry.value === "") return "";
  const { key, value } = entry;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number" && key.endsWith("Paisa")) return formatAmount(value);
  if (typeof value === "number" && key.endsWith("Milli")) return formatQuantity(value);
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) return formatBsDateTime(value);
  return CODE_KEYS.has(key) ? auditLabel(String(value)) : String(value);
}

/** The fields that differ, or every field when there was nothing before. Ids are left out. */
export function changedFields(before: unknown, after: unknown): FieldChange[] {
  const previous = flatten(before);
  const next = flatten(after);
  return [...new Set([...previous.keys(), ...next.keys()])]
    .filter((field) => !/(^|\s)id$/i.test(field))
    .map((field) => ({
      field,
      before: display(previous.get(field)),
      after: display(next.get(field)),
    }))
    .filter((change) => change.before !== change.after);
}
