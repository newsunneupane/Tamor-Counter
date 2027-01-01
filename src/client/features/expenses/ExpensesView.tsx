"use client";

import { Plus, Settings2 } from "lucide-react";
import { useCallback, useState } from "react";
import { ReversalBadge } from "@/client/components/ReversalBadge";
import { ReversalDialog } from "@/client/components/ReversalDialog";
import { Badge } from "@/client/components/ui/Badge";
import { Button } from "@/client/components/ui/Button";
import { DataTable, type Column } from "@/client/components/ui/DataTable";
import { SearchField } from "@/client/components/ui/Field";
import { PageHeader } from "@/client/components/ui/PageHeader";
import { useOpenDaybookId } from "@/client/hooks/useDaybook";
import { useExpensePolicy, useExpenses } from "@/client/hooks/useExpenses";
import { usePagedSearch } from "@/client/hooks/usePagedSearch";
import { API } from "@/shared/api";
import { formatDateTime } from "@/shared/date";
import { formatMoney } from "@/shared/money";
import { PAYMENT_LABELS } from "@/shared/sale";
import type { ExpenseDto } from "@/shared/types";
import { CategoriesDialog } from "./CategoriesDialog";
import { ExpenseDialog } from "./ExpenseDialog";

const REFRESH = [API.expenses, API.daybooks];

const COLUMNS: Column<ExpenseDto>[] = [
  {
    header: "Expense",
    cell: (expense) => (
      <>
        <p className="font-medium">
          {expense.description} <ReversalBadge state={expense.reversal} />
        </p>
        <p className="text-slate-500">
          {expense.expenseNumber} · {formatDateTime(expense.createdAt)}
        </p>
      </>
    ),
  },
  { header: "Category", cell: (expense) => <Badge>{expense.categoryName}</Badge> },
  {
    header: "Amount",
    cell: (expense) => (
      <span className={`tabular-nums ${expense.reversal === "REVERSED" ? "line-through" : ""}`}>
        {formatMoney(expense.amountPaisa)}
      </span>
    ),
  },
  { header: "Paid by", cell: (expense) => PAYMENT_LABELS[expense.paymentMethod] },
  { header: "By", cell: (expense) => expense.recordedByName },
];

type Open = { type: "new" | "setup" } | { type: "reverse"; expense: ExpenseDto } | null;

export function ExpensesView({ isAdmin }: { isAdmin: boolean }) {
  const { search, debouncedSearch, page, setPage, onSearchChange } = usePagedSearch();
  const [open, setOpen] = useState<Open>(null);
  const list = useExpenses(debouncedSearch, page);
  const policy = useExpensePolicy();
  const openDaybookId = useOpenDaybookId();
  const close = useCallback(() => setOpen(null), []);

  const renderActions = useCallback(
    (expense: ExpenseDto) =>
      isAdmin && !expense.reversal && openDaybookId ? (
        <Button variant="ghost" onClick={() => setOpen({ type: "reverse", expense })}>
          Reverse
        </Button>
      ) : null,
    [isAdmin, openDaybookId],
  );

  return (
    <>
      <PageHeader
        title="Expenses"
        description={isAdmin ? "Money spent by the business" : "What you recorded today"}
        action={
          <div className="flex gap-2">
            {isAdmin && (
              <Button variant="secondary" onClick={() => setOpen({ type: "setup" })}>
                <Settings2 aria-hidden className="size-4" />
                Setup
              </Button>
            )}
            <Button
              disabled={!policy?.allowed || !openDaybookId}
              onClick={() => setOpen({ type: "new" })}
            >
              <Plus aria-hidden className="size-4" />
              New expense
            </Button>
          </div>
        }
      />
      {policy && !policy.allowed && (
        <p className="text-sm text-slate-500">You are not allowed to record expenses.</p>
      )}
      {policy?.allowed && !openDaybookId && (
        <p className="text-sm text-slate-500">Expenses can be recorded once a daybook is open.</p>
      )}
      <SearchField label="Search expenses" value={search} onChange={onSearchChange} />
      <DataTable
        columns={COLUMNS}
        actions={renderActions}
        list={list}
        emptyText="No expenses yet."
        onPageChange={setPage}
      />
      {open?.type === "new" && policy && <ExpenseDialog policy={policy} onClose={close} />}
      {open?.type === "setup" && <CategoriesDialog onClose={close} />}
      {open?.type === "reverse" && (
        <ReversalDialog
          title={`Reverse ${open.expense.expenseNumber}`}
          url={`${API.expenses}/${open.expense.id}`}
          refresh={REFRESH}
          onClose={close}
        />
      )}
    </>
  );
}
