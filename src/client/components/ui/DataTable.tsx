import { memo, type ReactNode } from "react";
import type { PageMeta } from "@/shared/types";
import { Card } from "./Card";
import { ErrorMessage } from "./ErrorMessage";
import { Pagination } from "./Pagination";

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
}

interface RowProps<T> {
  row: T;
  columns: readonly Column<T>[];
  actions?: (row: T) => ReactNode;
}

// On phones each row becomes a card: the first column is its title, the rest are labelled lines
function RowBase<T>({ row, columns, actions }: RowProps<T>) {
  return (
    <tr className="block p-4 md:table-row md:p-0 md:hover:bg-slate-50">
      {columns.map((column, index) => (
        <td
          key={column.header}
          className="flex items-center justify-between gap-4 py-1 first:block first:pb-2 md:table-cell md:px-4 md:py-3 md:first:table-cell md:first:pb-3"
        >
          {index > 0 && <span className="text-slate-500 md:hidden">{column.header}</span>}
          <div className="min-w-0 text-right break-words md:text-left [td:first-child>&]:text-left">
            {column.cell(row)}
          </div>
        </td>
      ))}
      {actions && (
        <td className="block pt-3 md:table-cell md:px-4 md:py-2">
          <div className="flex gap-2 md:justify-end [&>*]:flex-1 md:[&>*]:flex-none">
            {actions(row)}
          </div>
        </td>
      )}
    </tr>
  );
}

const Row = memo(RowBase) as typeof RowBase;

interface Props<T> extends Omit<RowProps<T>, "row"> {
  list: { items?: T[]; meta?: PageMeta; error?: Error; isLoading: boolean };
  emptyText: string;
  onPageChange: (page: number) => void;
}

export function DataTable<T extends { id: string }>({
  columns,
  actions,
  list,
  emptyText,
  onPageChange,
}: Props<T>) {
  const { items, meta, error, isLoading } = list;
  return (
    <div className="space-y-3">
      <ErrorMessage message={error?.message} />
      <Card className="overflow-x-auto">
        <table className="block w-full text-left text-sm md:table">
          <thead className="hidden border-b border-slate-200 bg-slate-50 md:table-header-group">
            <tr>
              {columns.map((column) => (
                <th key={column.header} className="px-4 py-3 text-xs font-medium text-slate-500 uppercase">
                  {column.header}
                </th>
              ))}
              {actions && <th aria-label="Actions" />}
            </tr>
          </thead>
          <tbody className="block divide-y divide-slate-100 md:table-row-group">
            {items?.map((row) => (
              <Row key={row.id} row={row} columns={columns} actions={actions} />
            ))}
          </tbody>
        </table>
        {isLoading && <p className="p-6 text-center text-sm text-slate-500">Loading...</p>}
        {items?.length === 0 && <p className="p-6 text-center text-sm text-slate-500">{emptyText}</p>}
      </Card>
      {meta && <Pagination meta={meta} onPageChange={onPageChange} />}
    </div>
  );
}
