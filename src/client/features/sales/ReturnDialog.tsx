"use client";

import { memo, useCallback, useMemo, useState } from "react";
import { Button } from "@/client/components/ui/Button";
import { TextField } from "@/client/components/ui/Field";
import { FormDialog } from "@/client/components/ui/FormDialog";
import { parseWith, text } from "@/client/features/daybook/forms";
import { useSaleCorrections, useSaleReturns } from "@/client/hooks/useSales";
import { formatMoney, paisaToRupees, rupeesToPaisa } from "@/shared/money";
import { formatQuantity, quantityToMilli } from "@/shared/quantity";
import {
  REFUND_KEYS,
  REFUND_LABELS,
  refundFor,
  requiredCreditNote,
  type RefundKey,
} from "@/shared/sale";
import { returnSaleSchema } from "@/shared/schemas/sale";
import type { SaleDto } from "@/shared/types";

const NO_REFUNDS: Record<RefundKey, string> = {
  creditNotePaisa: "",
  cashPaisa: "",
  qrPaisa: "",
  bankPaisa: "",
};

const toPaisa = (value: string) => (value.trim() ? rupeesToPaisa(value) : 0);

export const ReturnDialog = memo(function ReturnDialog({
  sale,
  onClose,
}: {
  sale: SaleDto;
  onClose: () => void;
}) {
  const { returnSale } = useSaleCorrections();
  const [quantities, setQuantities] = useState(() => sale.items.map(() => ""));
  const [refunds, setRefunds] = useState(NO_REFUNDS);

  const milli = useMemo(
    () => quantities.map((value) => (value.trim() ? quantityToMilli(value) : 0)),
    [quantities],
  );
  const refundPaisa = useMemo(
    () => refundFor(sale, milli.map((value) => value ?? 0)),
    [sale, milli],
  );
  const { data, error } = useSaleReturns(sale.id);
  // Until the due is known, a refund cannot be split correctly
  const dueUnknown = Boolean(sale.customerName) && !data;
  const dueFirst = requiredCreditNote(refundPaisa, sale, data?.customerDuePaisa ?? 0);
  // The whole refund is unpaid credit, so there is nothing for the admin to split
  const onlyDue = refundPaisa > 0 && dueFirst === refundPaisa;
  const keys = sale.customerName ? REFUND_KEYS : REFUND_KEYS.filter((k) => k !== "creditNotePaisa");
  const remaining = refundPaisa - keys.reduce((sum, key) => sum + (toPaisa(refunds[key]) ?? 0), 0);

  // Puts what must come off the due there, and the rest on the chosen line
  const fill = useCallback(
    (key: RefundKey) => {
      const rest = refundPaisa - dueFirst;
      setRefunds({
        ...NO_REFUNDS,
        ...(dueFirst > 0 && { creditNotePaisa: paisaToRupees(dueFirst) }),
        [key]: paisaToRupees(key === "creditNotePaisa" ? refundPaisa : rest),
      });
    },
    [refundPaisa, dueFirst],
  );

  const save = useCallback(
    (form: FormData) => {
      if (milli.some((value) => value === null || value < 0)) {
        throw new Error("Quantities must be numbers with up to 3 decimals");
      }
      const entered = onlyDue
        ? { ...NO_REFUNDS, creditNotePaisa: paisaToRupees(refundPaisa) }
        : refunds;
      const amounts = Object.fromEntries(
        REFUND_KEYS.map((key) => {
          const paisa = toPaisa(entered[key]);
          if (paisa === null) throw new Error("Amounts must look like 500 or 500.50");
          return [key, paisa];
        }),
      );
      return returnSale(
        sale.id,
        parseWith(returnSaleSchema, {
          reason: text(form, "reason"),
          items: milli
            .map((quantityMilli, line) => ({ line, quantityMilli }))
            .filter((item) => item.quantityMilli),
          refunds: amounts,
        }),
      );
    },
    [sale.id, milli, refunds, onlyDue, refundPaisa, returnSale],
  );

  return (
    <FormDialog
      title={`Return on ${sale.saleNumber}`}
      submitLabel="Record return"
      onSave={save}
      onClose={onClose}
    >
      {sale.items.map((item, index) => {
        const left = item.quantityMilli - item.returnedQuantityMilli;
        return (
          <div key={index} className="sm:col-span-2">
            <TextField
              label={`${item.name}: up to ${formatQuantity(left)} ${item.unit}`}
              inputMode="decimal"
              placeholder="0"
              disabled={left === 0}
              value={quantities[index]}
              onChange={(e) =>
                setQuantities((all) => all.map((v, i) => (i === index ? e.target.value : v)))
              }
            />
          </div>
        );
      })}

      <p className="font-medium sm:col-span-2">
        Refund: <span className="tabular-nums">{formatMoney(refundPaisa)}</span>
      </p>
      {dueUnknown ? (
        <p className="text-sm text-slate-500 sm:col-span-2">
          {error?.message ?? "Checking the customer's due..."}
        </p>
      ) : onlyDue ? (
        <p className="text-sm text-slate-600 sm:col-span-2">
          All of it comes off the customer&apos;s due. No money is given back.
        </p>
      ) : (
        <>
          {dueFirst > 0 && (
            <p className="text-sm text-slate-600 sm:col-span-2">
              At least {formatMoney(dueFirst)} comes off the customer&apos;s due first.
            </p>
          )}
          {keys.map((key) => (
            <div key={key} className="flex items-end gap-2">
              <div className="flex-1">
                <TextField
                  label={`${REFUND_LABELS[key]} (NPR)`}
                  inputMode="decimal"
                  value={refunds[key]}
                  onChange={(e) => setRefunds((all) => ({ ...all, [key]: e.target.value }))}
                />
              </div>
              <Button
                variant="secondary"
                disabled={refundPaisa <= 0}
                aria-label={`Refund all: ${REFUND_LABELS[key]}`}
                onClick={() => fill(key)}
              >
                Full
              </Button>
            </div>
          ))}
          {remaining !== 0 && (
            <p className="text-sm font-medium text-amber-700 sm:col-span-2">
              {remaining > 0 ? "Still to refund" : "Too much"}: {formatMoney(Math.abs(remaining))}
            </p>
          )}
        </>
      )}
      <div className="sm:col-span-2">
        <TextField label="Reason" name="reason" required />
      </div>
    </FormDialog>
  );
});
