"use client";

import { memo, useCallback } from "react";
import { SelectField, TextField } from "@/client/components/ui/Field";
import { FormDialog } from "@/client/components/ui/FormDialog";
import { amount, parseWith, text } from "@/client/features/daybook/forms";
import { useCustomerMutations } from "@/client/hooks/useCustomers";
import { formatMoney } from "@/shared/money";
import { PAYMENT_LABELS, PAYMENT_METHODS } from "@/shared/sale";
import { repaymentSchema } from "@/shared/schemas/customer";
import type { CustomerDto } from "@/shared/types";

interface Props {
  customer: CustomerDto;
  onClose: () => void;
}

export const RepaymentDialog = memo(function RepaymentDialog({ customer, onClose }: Props) {
  const { repay } = useCustomerMutations();

  const save = useCallback(
    (form: FormData) =>
      repay(
        customer.id,
        parseWith(repaymentSchema, {
          amountPaisa: amount(form, "amount", "Amount"),
          method: text(form, "method"),
          referenceNumber: text(form, "referenceNumber"),
          notes: text(form, "notes"),
        }),
      ),
    [customer.id, repay],
  );

  return (
    <FormDialog title={`Repayment: ${customer.name}`} submitLabel="Record" onSave={save} onClose={onClose}>
      <p className="text-sm text-slate-600 sm:col-span-2">
        Due: <strong>{formatMoney(customer.outstandingBalancePaisa)}</strong>
      </p>
      <TextField label="Amount (NPR)" name="amount" inputMode="decimal" required />
      <SelectField label="Paid by" name="method" options={PAYMENT_METHODS} optionLabels={PAYMENT_LABELS} />
      <TextField label="Reference (optional)" name="referenceNumber" />
      <TextField label="Note (optional)" name="notes" />
    </FormDialog>
  );
});
