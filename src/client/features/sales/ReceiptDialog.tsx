"use client";

import { Printer } from "lucide-react";
import { memo } from "react";
import { Button } from "@/client/components/ui/Button";
import { Dialog } from "@/client/components/ui/Dialog";
import { APP_NAME } from "@/shared/constants";
import { formatDateTime } from "@/shared/date";
import { formatMoney } from "@/shared/money";
import { formatQuantity } from "@/shared/quantity";
import { SALE_STATUS_LABELS } from "@/shared/sale";
import type { SaleDto } from "@/shared/types";

const Line = ({ label, paisa, strong }: { label: string; paisa: number; strong?: boolean }) => (
  <div className={`flex justify-between gap-3 ${strong ? "text-base font-semibold" : ""}`}>
    <span>{label}</span>
    <span className="tabular-nums">{formatMoney(paisa)}</span>
  </div>
);

export const ReceiptDialog = memo(function ReceiptDialog({
  sale,
  onClose,
}: {
  sale: SaleDto;
  onClose: () => void;
}) {
  const { cashPaisa, qrPaisa, bankPaisa, creditPaisa } = sale.payments;
  const paid = [
    ["Cash", cashPaisa],
    ["QR", qrPaisa],
    ["Bank", bankPaisa],
    ["Credit", creditPaisa],
  ] as const;

  return (
    <Dialog title="Receipt" onClose={onClose}>
      <div className="receipt space-y-3 p-5 text-sm">
        <div className="text-center">
          <p className="text-base font-semibold">{APP_NAME}</p>
          <p>{sale.saleNumber}</p>
          <p className="text-slate-500">{formatDateTime(sale.createdAt)}</p>
          {sale.status !== "COMPLETED" && (
            <p className="font-semibold uppercase">{SALE_STATUS_LABELS[sale.status]}</p>
          )}
          {sale.reversalReason && <p>{sale.reversalReason}</p>}
        </div>
        <div>
          <p>Cashier: {sale.cashierName}</p>
          {sale.customerName && <p>Customer: {sale.customerName}</p>}
        </div>
        <ul className="space-y-2 border-y border-dashed border-slate-300 py-3">
          {sale.items.map((item, index) => (
            <li key={index}>
              <p className="font-medium">{item.name}</p>
              <Line
                label={`${formatQuantity(item.quantityMilli)} ${item.unit} × ${formatMoney(item.actualSellingPricePaisa)}`}
                paisa={item.lineSubtotalPaisa}
              />
            </li>
          ))}
        </ul>
        {sale.discountPaisa > 0 && (
          <>
            <Line label="Subtotal" paisa={sale.subtotalPaisa} />
            <Line label="Discount" paisa={sale.discountPaisa} />
          </>
        )}
        <Line label="Total" paisa={sale.totalAmountPaisa} strong />
        {sale.returnedAmountPaisa > 0 && <Line label="Returned" paisa={sale.returnedAmountPaisa} />}
        {paid.map(
          ([label, paisa]) => paisa > 0 && <Line key={label} label={label} paisa={paisa} />,
        )}
      </div>
      <div className="flex gap-2 p-5 pt-0 print:hidden [&>*]:flex-1">
        <Button variant="secondary" onClick={() => window.print()}>
          <Printer aria-hidden className="size-4" />
          Print
        </Button>
        <Button onClick={onClose}>Done</Button>
      </div>
    </Dialog>
  );
});
