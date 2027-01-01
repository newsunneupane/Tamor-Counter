"use client";

import { memo, useCallback } from "react";
import { SelectField, TextField } from "@/client/components/ui/Field";
import { FormDialog } from "@/client/components/ui/FormDialog";
import { useDaybookMutations } from "@/client/hooks/useDaybook";
import { CASH_MOVEMENT_LABELS, CASH_MOVEMENT_TYPES } from "@/shared/daybook";
import { createCashMovementSchema } from "@/shared/schemas/daybook";
import { amount, parseWith, text } from "./forms";

export const CashMovementDialog = memo(function CashMovementDialog({
  onClose,
}: {
  onClose: () => void;
}) {
  const { recordCashMovement } = useDaybookMutations();

  const save = useCallback(
    (form: FormData) =>
      recordCashMovement(
        parseWith(createCashMovementSchema, {
          movementType: text(form, "movementType"),
          amountPaisa: amount(form, "amount", "Amount"),
          referenceNumber: text(form, "referenceNumber"),
          notes: text(form, "notes"),
        }),
      ),
    [recordCashMovement],
  );

  return (
    <FormDialog title="Move money" onSave={save} onClose={onClose}>
      <SelectField
        label="Type"
        name="movementType"
        options={CASH_MOVEMENT_TYPES}
        optionLabels={CASH_MOVEMENT_LABELS}
      />
      <TextField label="Amount (NPR)" name="amount" inputMode="decimal" required />
      <TextField label="Reference (optional)" name="referenceNumber" />
      <TextField label="Note" name="notes" required />
    </FormDialog>
  );
});
