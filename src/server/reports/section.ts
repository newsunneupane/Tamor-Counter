import type { CellType, ReportColumn, ReportRow, ReportSection } from "@/shared/reports";

const column =
  (type: CellType, totalled = false) =>
  (key: string, label: string): ReportColumn => ({ key, label, type, ...(totalled && { total: true }) });

export const col = {
  text: column("text"),
  date: column("date"),
  datetime: column("datetime"),
  /** Added up in the totals row */
  money: column("money", true),
  /** Never added up: prices, balances and other point-in-time amounts */
  amount: column("money"),
  count: column("number", true),
  quantity: column("quantity"),
  percent: column("percent"),
};

export function section(columns: ReportColumn[], rows: ReportRow[], title?: string): ReportSection {
  const totalled = columns.filter((item) => item.total);
  if (!totalled.length || !rows.length) return { title, columns, rows };

  const totals: ReportRow = { [columns[0].key]: "Total" };
  for (const { key } of totalled) {
    totals[key] = rows.reduce((sum, row) => sum + Number(row[key] ?? 0), 0);
  }
  return { title, columns, rows, totals };
}

/** A two-column list of names and amounts, used for formal sheets. */
export const statement = (title: string, lines: [string, number][]) =>
  section(
    [col.text("item", "Item"), col.amount("amount", "Amount")],
    lines.map(([item, amount]) => ({ item, amount })),
    title,
  );

export function groupBy<T>(items: readonly T[], keyOf: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

export const sumBy = <T>(items: readonly T[], valueOf: (item: T) => number) =>
  items.reduce((sum, item) => sum + valueOf(item), 0);
