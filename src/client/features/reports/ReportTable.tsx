"use client";

import { memo, useMemo, useState } from "react";
import { Card } from "@/client/components/ui/Card";
import { DataTable, type Column } from "@/client/components/ui/DataTable";
import {
  formatCell,
  isNumericCell,
  type CellType,
  type ReportRow,
  type ReportSection,
} from "@/shared/reports";

const ROWS_PER_PAGE = 50;

type Row = ReportRow & { id: string };

// Figures and dates stay on one line; a wide table scrolls instead
const cellStyle = (type: CellType) => {
  if (type === "text") return undefined;
  return isNumericCell(type) ? "whitespace-nowrap tabular-nums" : "whitespace-nowrap";
};

export const ReportTable = memo(function ReportTable({ section }: { section: ReportSection }) {
  const { title, columns, rows, totals } = section;
  const [page, setPage] = useState(1);

  const tableColumns = useMemo<Column<Row>[]>(
    () =>
      columns.map(({ key, label, type }) => ({
        header: label,
        cell: (row) => (
          <span className={cellStyle(type)}>
            {formatCell(row[key], type)}
          </span>
        ),
      })),
    [columns],
  );

  // A refetch can leave fewer pages than the one being shown
  const current = Math.min(page, Math.max(1, Math.ceil(rows.length / ROWS_PER_PAGE)));
  const list = useMemo(() => {
    const start = (current - 1) * ROWS_PER_PAGE;
    return {
      items: rows
        .slice(start, start + ROWS_PER_PAGE)
        .map((row, index): Row => ({ ...row, id: String(start + index) })),
      meta: { page: current, limit: ROWS_PER_PAGE, total: rows.length },
      isLoading: false,
    };
  }, [rows, current]);

  return (
    <section className="space-y-2">
      {title && <h2 className="font-semibold">{title}</h2>}
      <DataTable columns={tableColumns} list={list} emptyText="Nothing to show." onPageChange={setPage} />
      {totals && (
        <Card className="p-4">
          <h3 className="text-sm font-semibold">Totals</h3>
          <dl className="mt-2 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3 lg:grid-cols-4">
            {columns
              .filter((column) => column.total)
              .map(({ key, label, type }) => (
                <div key={key} className="flex justify-between gap-3 sm:block">
                  <dt className="text-slate-500">{label}</dt>
                  <dd className="font-medium tabular-nums">{formatCell(totals[key], type)}</dd>
                </div>
              ))}
          </dl>
        </Card>
      )}
    </section>
  );
});
