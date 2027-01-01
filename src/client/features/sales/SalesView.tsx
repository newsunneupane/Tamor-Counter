"use client";

import { useCallback, useState } from "react";
import { Badge, type Tone } from "@/client/components/ui/Badge";
import { Button } from "@/client/components/ui/Button";
import { DataTable, type Column } from "@/client/components/ui/DataTable";
import { SearchField } from "@/client/components/ui/Field";
import { PageHeader } from "@/client/components/ui/PageHeader";
import { usePagedSearch } from "@/client/hooks/usePagedSearch";
import { useOpenDaybookId } from "@/client/hooks/useDaybook";
import { useSales } from "@/client/hooks/useSales";
import { formatDateTime } from "@/shared/date";
import { formatMoney } from "@/shared/money";
import { SALE_STATUS_LABELS } from "@/shared/sale";
import type { SaleDto } from "@/shared/types";
import { ReceiptDialog } from "./ReceiptDialog";
import { ReturnDialog } from "./ReturnDialog";
import { ReturnsDialog } from "./ReturnsDialog";
import { ReverseDialog } from "./ReverseDialog";

const PAYMENT_BADGES: [keyof SaleDto["payments"], string, Tone][] = [
  ["cashPaisa", "Cash", "success"],
  ["qrPaisa", "QR", "neutral"],
  ["bankPaisa", "Bank", "neutral"],
  ["creditPaisa", "Credit", "warning"],
];

const COLUMNS: Column<SaleDto>[] = [
  {
    header: "Sale",
    cell: (sale) => (
      <>
        <p className="font-medium">
          {sale.saleNumber}{" "}
          {sale.status !== "COMPLETED" && (
            <Badge tone={sale.status === "REVERSED" ? "danger" : "warning"}>
              {SALE_STATUS_LABELS[sale.status]}
            </Badge>
          )}
        </p>
        <p className="text-slate-500">{formatDateTime(sale.createdAt)}</p>
      </>
    ),
  },
  { header: "Customer", cell: (sale) => sale.customerName ?? "Walk-in" },
  { header: "Cashier", cell: (sale) => sale.cashierName },
  {
    header: "Total",
    cell: (sale) => <span className="tabular-nums">{formatMoney(sale.totalAmountPaisa)}</span>,
  },
  {
    header: "Paid by",
    cell: (sale) => (
      <span className="inline-flex flex-wrap gap-1">
        {PAYMENT_BADGES.filter(([key]) => sale.payments[key] > 0).map(([key, label, tone]) => (
          <Badge key={key} tone={tone}>
            {label}
          </Badge>
        ))}
      </span>
    ),
  },
];

export function SalesView({ isAdmin }: { isAdmin: boolean }) {
  const { search, debouncedSearch, page, setPage, onSearchChange } = usePagedSearch();
  const [open, setOpen] = useState<{
    type: "receipt" | "return" | "returns" | "reverse";
    sale: SaleDto;
  } | null>(null);
  const openDaybookId = useOpenDaybookId();
  const list = useSales(debouncedSearch, page);
  const close = useCallback(() => setOpen(null), []);
  const renderActions = useCallback(
    (sale: SaleDto) => {
      const canReturn =
        isAdmin && openDaybookId && sale.status !== "REVERSED" && sale.status !== "RETURNED";
      const canReverse =
        isAdmin && sale.status === "COMPLETED" && sale.daybookId === openDaybookId;
      return (
        <>
          <Button variant="secondary" onClick={() => setOpen({ type: "receipt", sale })}>
            Receipt
          </Button>
          {canReturn && (
            <Button variant="secondary" onClick={() => setOpen({ type: "return", sale })}>
              Return
            </Button>
          )}
          {isAdmin && (sale.status === "PARTIALLY_RETURNED" || sale.status === "RETURNED") && (
            <Button variant="ghost" onClick={() => setOpen({ type: "returns", sale })}>
              Returns
            </Button>
          )}
          {canReverse && (
            <Button variant="ghost" onClick={() => setOpen({ type: "reverse", sale })}>
              Reverse
            </Button>
          )}
        </>
      );
    },
    [isAdmin, openDaybookId],
  );

  return (
    <>
      <PageHeader
        title={isAdmin ? "Sales" : "My sales today"}
        description={isAdmin ? "Every counter sale, newest first" : undefined}
      />
      <SearchField label="Search sale number or customer" value={search} onChange={onSearchChange} />
      <DataTable
        columns={COLUMNS}
        actions={renderActions}
        list={list}
        emptyText="No sales yet."
        onPageChange={setPage}
      />
      {open?.type === "receipt" && <ReceiptDialog sale={open.sale} onClose={close} />}
      {open?.type === "return" && <ReturnDialog sale={open.sale} onClose={close} />}
      {open?.type === "returns" && (
        <ReturnsDialog sale={open.sale} canReverse={Boolean(openDaybookId)} onClose={close} />
      )}
      {open?.type === "reverse" && <ReverseDialog sale={open.sale} onClose={close} />}
    </>
  );
}
