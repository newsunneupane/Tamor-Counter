"use client";

import { memo, useCallback, useState, type ChangeEvent } from "react";
import { TextField } from "@/client/components/ui/Field";
import { FormDialog } from "@/client/components/ui/FormDialog";
import { useDaybookMutations } from "@/client/hooks/useDaybook";
import { formatMoney, rupeesToPaisa } from "@/shared/money";
import { closeDaybookSchema } from "@/shared/schemas/daybook";
import { amount, parseWith, text } from "./forms";

interface Props {
  daybookId: string;
  expectedCashPaisa: number;
  onClose: () => void;
}

export const CloseDaybookDialog = memo(function CloseDaybookDialog({
  daybookId,
  expectedCashPaisa,
  onClose,
}: Props) {
  const { closeDaybook } = useDaybookMutations();
  const [counted, setCounted] = useState("");
  const countedPaisa = rupeesToPaisa(counted);
  const variance = countedPaisa === null ? null : countedPaisa - expectedCashPaisa;

  const handleCounted = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setCounted(event.target.value),
    [],
  );
  const save = useCallback(
    (form: FormData) =>
      closeDaybook(
        daybookId,
        parseWith(closeDaybookSchema, {
          actualCashCountedPaisa: amount(form, "counted", "Counted cash"),
          varianceNotes: text(form, "varianceNotes"),
        }),
      ),
    [daybookId, closeDaybook],
  );

  return (
    <FormDialog title="Close daybook" submitLabel="Close day" onSave={save} onClose={onClose}>
      <p className="text-sm text-slate-600 sm:col-span-2">
        Expected cash in the drawer: <strong>{formatMoney(expectedCashPaisa)}</strong>
      </p>
      <TextField
        label="Cash counted (NPR)"
        name="counted"
        inputMode="decimal"
        value={counted}
        onChange={handleCounted}
        required
      />
      <TextField label={variance ? "Reason for difference" : "Notes (optional)"} name="varianceNotes" required={!!variance} />
      {variance !== null && (
        <p
          role="status"
          className={`text-sm font-medium sm:col-span-2 ${variance === 0 ? "text-emerald-700" : "text-red-700"}`}
        >
          {variance === 0
            ? "Cash matches."
            : `${variance < 0 ? "Short" : "Excess"} by ${formatMoney(Math.abs(variance))}`}
        </p>
      )}
    </FormDialog>
  );
});
