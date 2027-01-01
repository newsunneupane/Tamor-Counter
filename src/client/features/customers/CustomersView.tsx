"use client";

import { Plus } from "lucide-react";
import { useCallback, useState, type ChangeEvent } from "react";
import { Badge } from "@/client/components/ui/Badge";
import { Button } from "@/client/components/ui/Button";
import { DataTable, type Column } from "@/client/components/ui/DataTable";
import { CheckboxField, SearchField } from "@/client/components/ui/Field";
import { PageHeader } from "@/client/components/ui/PageHeader";
import { useCustomers } from "@/client/hooks/useCustomers";
import { usePagedSearch } from "@/client/hooks/usePagedSearch";
import { formatMoney } from "@/shared/money";
import type { CustomerDto } from "@/shared/types";
import { CustomerFormDialog } from "./CustomerFormDialog";
import { LedgerDialog } from "./LedgerDialog";
import { RepaymentDialog } from "./RepaymentDialog";

const COLUMNS: Column<CustomerDto>[] = [
  {
    header: "Customer",
    cell: (customer) => (
      <>
        <p className="font-medium">
          {customer.name}{" "}
          {customer.status !== "ACTIVE" && (
            <Badge tone="danger">{customer.status.toLowerCase()}</Badge>
          )}
        </p>
        <p className="text-slate-500">
          {customer.customerCode} · {customer.phone}
        </p>
      </>
    ),
  },
  {
    header: "Due",
    cell: ({ outstandingBalancePaisa: due }) => (
      <Badge tone={due > 0 ? "warning" : "success"}>{formatMoney(due)}</Badge>
    ),
  },
  {
    header: "Purchases",
    cell: (customer) => (
      <span className="tabular-nums">{formatMoney(customer.totalPurchasesPaisa)}</span>
    ),
  },
];

type Open =
  | { type: "form"; customer: CustomerDto | null }
  | { type: "repay" | "ledger"; customer: CustomerDto }
  | null;

export function CustomersView({ isAdmin }: { isAdmin: boolean }) {
  const { search, debouncedSearch, page, setPage, onSearchChange } = usePagedSearch();
  const [dues, setDues] = useState(false);
  const [open, setOpen] = useState<Open>(null);
  const list = useCustomers(debouncedSearch, page, dues);

  const close = useCallback(() => setOpen(null), []);
  const handleDues = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      setDues(event.target.checked);
      setPage(1);
    },
    [setPage],
  );
  const renderActions = useCallback(
    (customer: CustomerDto) => (
      <>
        {customer.outstandingBalancePaisa > 0 && (
          <Button onClick={() => setOpen({ type: "repay", customer })}>Repay</Button>
        )}
        <Button variant="secondary" onClick={() => setOpen({ type: "ledger", customer })}>
          Ledger
        </Button>
        {isAdmin && (
          <Button variant="secondary" onClick={() => setOpen({ type: "form", customer })}>
            Edit
          </Button>
        )}
      </>
    ),
    [isAdmin],
  );

  return (
    <>
      <PageHeader
        title="Customers"
        description="Credit accounts and repayments"
        action={
          isAdmin && (
            <Button onClick={() => setOpen({ type: "form", customer: null })}>
              <Plus aria-hidden className="size-4" />
              New customer
            </Button>
          )
        }
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <SearchField label="Search name, phone or code" value={search} onChange={onSearchChange} />
        <CheckboxField label="With dues only" checked={dues} onChange={handleDues} />
      </div>
      <DataTable
        columns={COLUMNS}
        actions={renderActions}
        list={list}
        emptyText="No customers found."
        onPageChange={setPage}
      />
      {open?.type === "form" && <CustomerFormDialog customer={open.customer} onClose={close} />}
      {open?.type === "repay" && <RepaymentDialog customer={open.customer} onClose={close} />}
      {open?.type === "ledger" && <LedgerDialog customer={open.customer} canReverse={isAdmin} onClose={close} />}
    </>
  );
}
