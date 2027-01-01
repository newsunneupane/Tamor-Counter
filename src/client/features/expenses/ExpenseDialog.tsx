"use client";

import { memo, useCallback } from "react";
import { SelectField, TextField } from "@/client/components/ui/Field";
import { FormDialog } from "@/client/components/ui/FormDialog";
import { amount, parseWith, text } from "@/client/features/daybook/forms";
import { useCategories, useExpenseMutations } from "@/client/hooks/useExpenses";
import { formatMoney } from "@/shared/money";
import { PAYMENT_LABELS } from "@/shared/sale";
import { createExpenseSchema } from "@/shared/schemas/expense";
import type { ExpensePolicyDto } from "@/shared/types";

interface Props {
  policy: ExpensePolicyDto;
  onClose: () => void;
}

export const ExpenseDialog = memo(function ExpenseDialog({ policy, onClose }: Props) {
  const { categories } = useCategories();
  const { recordExpense } = useExpenseMutations();
  const active = categories?.filter((category) => category.isActive) ?? [];

  const save = useCallback(
    (form: FormData) => {
      const categoryId = text(form, "categoryId");
      if (!categoryId) throw new Error("An admin needs to add an expense category first");
      return recordExpense(
        parseWith(createExpenseSchema, {
          categoryId,
          description: text(form, "description"),
          amountPaisa: amount(form, "amount", "Amount"),
          paymentMethod: text(form, "paymentMethod"),
        }),
      );
    },
    [recordExpense],
  );

  return (
    <FormDialog title="New expense" submitLabel="Record" onSave={save} onClose={onClose}>
      <SelectField
        label="Category"
        name="categoryId"
        options={active.map((category) => category.id)}
        optionLabels={Object.fromEntries(active.map((category) => [category.id, category.name]))}
      />
      <SelectField label="Paid by" name="paymentMethod" options={policy.methods} optionLabels={PAYMENT_LABELS} />
      <TextField label="Amount (NPR)" name="amount" inputMode="decimal" required />
      <TextField label="Description" name="description" required />
      {policy.maxAmountPaisa !== null && (
        <p className="text-sm text-slate-500 sm:col-span-2">
          Your limit is {formatMoney(policy.maxAmountPaisa)} per expense.
        </p>
      )}
    </FormDialog>
  );
});
