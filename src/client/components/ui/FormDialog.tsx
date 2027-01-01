"use client";

import { useCallback, type FormEvent, type ReactNode } from "react";
import { useSubmit } from "@/client/hooks/useSubmit";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import { ErrorMessage } from "./ErrorMessage";

interface Props {
  title: string;
  onSave: (form: FormData) => Promise<void>;
  onClose: () => void;
  submitLabel?: string;
  children: ReactNode;
}

export function FormDialog({ title, onSave, onClose, submitLabel = "Save", children }: Props) {
  const save = useCallback(
    async (form: FormData) => {
      await onSave(form);
      onClose();
    },
    [onSave, onClose],
  );
  const { submit, isPending, error } = useSubmit(save);

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      submit(new FormData(event.currentTarget));
    },
    [submit],
  );

  return (
    <Dialog title={title} onClose={onClose}>
      <form method="post" onSubmit={handleSubmit}>
        <div className="grid gap-4 p-5 sm:grid-cols-2">{children}</div>
        <footer className="sticky bottom-0 space-y-3 border-t border-slate-100 bg-white px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <ErrorMessage message={error} />
          <div className="flex justify-end gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : submitLabel}
            </Button>
          </div>
        </footer>
      </form>
    </Dialog>
  );
}
