"use client";

import { memo, useCallback } from "react";
import { TextField } from "@/client/components/ui/Field";
import { FormDialog } from "@/client/components/ui/FormDialog";
import { parseWith, text } from "@/client/features/daybook/forms";
import { useSaleCorrections } from "@/client/hooks/useSales";
import { formatMoney } from "@/shared/money";
import { reverseSaleSchema } from "@/shared/schemas/sale";
import type { SaleDto } from "@/shared/types";

export const ReverseDialog = memo(function ReverseDialog({
  sale,
  onClose,
}: {
  sale: SaleDto;
  onClose: () => void;
}) {
  const { reverseSale } = useSaleCorrections();
  const save = useCallback(
    (form: FormData) =>
      reverseSale(
        sale.id,
        parseWith(reverseSaleSchema, { reason: text(form, "reason") }).reason,
      ),
    [sale.id, reverseSale],
  );

  return (
    <FormDialog
      title={`Reverse ${sale.saleNumber}`}
      submitLabel="Reverse sale"
      onSave={save}
      onClose={onClose}
    >
      <p className="text-sm text-slate-600 sm:col-span-2">
        This cancels the whole sale of <strong>{formatMoney(sale.totalAmountPaisa)}</strong>: stock
        goes back, and its payments and credit are removed. It cannot be undone.
      </p>
      <TextField label="Reason" name="reason" required />
    </FormDialog>
  );
});
