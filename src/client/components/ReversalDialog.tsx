"use client";

import { memo, useCallback } from "react";
import { text, parseWith } from "@/client/features/daybook/forms";
import { useReversal } from "@/client/hooks/useReversal";
import { reversalSchema } from "@/shared/schemas/common";
import { TextField } from "./ui/Field";
import { FormDialog } from "./ui/FormDialog";

export interface ReversalDialogProps {
  title: string;
  /** The entry's API address, without "/reverse" */
  url: string;
  /** Endpoints whose cached data the reversal changes */
  refresh: readonly string[];
  onClose: () => void;
}

export const ReversalDialog = memo(function ReversalDialog({
  title,
  url,
  refresh,
  onClose,
}: ReversalDialogProps) {
  const reverse = useReversal(url, refresh);
  const save = useCallback(
    (form: FormData) =>
      reverse(parseWith(reversalSchema, { reason: text(form, "reason") }).reason),
    [reverse],
  );

  return (
    <FormDialog title={title} submitLabel="Reverse" onSave={save} onClose={onClose}>
      <p className="text-sm text-slate-500 sm:col-span-2">
        A reversing entry is added today. The original stays in the records.
      </p>
      <div className="sm:col-span-2">
        <TextField label="Reason" name="reason" required />
      </div>
    </FormDialog>
  );
});
