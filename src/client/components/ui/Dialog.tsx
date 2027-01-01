"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./Button";

/** A centred dialog on larger screens and a bottom sheet on phones. */
export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => dialogRef.current?.showModal(), []);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby={titleId}
      className="mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-full overflow-y-auto rounded-t-2xl bg-white shadow-xl backdrop:bg-slate-900/50 sm:my-auto sm:max-w-lg sm:rounded-2xl"
    >
      <header className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-3 print:hidden">
        <h2 id={titleId} className="font-semibold">
          {title}
        </h2>
        <Button variant="ghost" aria-label="Close" onClick={onClose} className="-mr-2 px-3">
          <X className="size-5" />
        </Button>
      </header>
      {children}
    </dialog>
  );
}
