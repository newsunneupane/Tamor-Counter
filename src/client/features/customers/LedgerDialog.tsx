"use client";

import { memo, useCallback, useState } from "react";
import { ReversalBadge } from "@/client/components/ReversalBadge";
import { ReversalDialog } from "@/client/components/ReversalDialog";
import { Button } from "@/client/components/ui/Button";
import { Dialog } from "@/client/components/ui/Dialog";
import { ErrorMessage } from "@/client/components/ui/ErrorMessage";
import { Pagination } from "@/client/components/ui/Pagination";
import { useLedger } from "@/client/hooks/useCustomers";
import { useOpenDaybookId } from "@/client/hooks/useDaybook";
import { formatMoney } from "@/shared/money";
import { API } from "@/shared/api";
import { LEDGER_LABELS } from "@/shared/sale";
import type { CustomerDto, LedgerEntryDto } from "@/shared/types";

const REFRESH = [API.customers, API.daybooks];

export const LedgerDialog = memo(function LedgerDialog({
  customer,
  canReverse,
  onClose,
}: {
  customer: CustomerDto;
  canReverse: boolean;
  onClose: () => void;
}) {
  const [page, setPage] = useState(1);
  const { items, meta, error, isLoading } = useLedger(customer.id, page);
  const openDaybookId = useOpenDaybookId();
  const [reversing, setReversing] = useState<LedgerEntryDto | null>(null);
  const dismiss = useCallback(() => setReversing(null), []);

  return (
    <>
    <Dialog title={`Ledger: ${customer.name}`} onClose={onClose}>
      <div className="space-y-3 p-5">
        <ErrorMessage message={error?.message} />
        {isLoading && <p className="text-sm text-slate-500">Loading...</p>}
        {items?.length === 0 && <p className="text-sm text-slate-500">No credit history yet.</p>}
        <ul className="divide-y divide-slate-100 text-sm">
          {items?.map((entry) => (
            <li key={entry.id} className="flex justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="font-medium">
                  {LEDGER_LABELS[entry.entryType]} <ReversalBadge state={entry.reversal} />
                </p>
                <p className="truncate text-slate-500">
                  {[entry.businessDate, entry.notes].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="text-right tabular-nums">
                <p className={entry.debitPaisa ? "text-red-700" : "text-emerald-700"}>
                  {entry.debitPaisa ? "+" : "-"}
                  {formatMoney(entry.debitPaisa || entry.creditPaisa)}
                </p>
                <p className="text-slate-500">Due {formatMoney(entry.balanceAfterPaisa)}</p>
                {canReverse && openDaybookId && entry.entryType === "REPAYMENT" && !entry.reversal && (
                  <Button variant="ghost" onClick={() => setReversing(entry)}>
                    Reverse
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
        {meta && <Pagination meta={meta} onPageChange={setPage} />}
      </div>
    </Dialog>
    {reversing && (
      <ReversalDialog
        title={`Reverse repayment of ${formatMoney(reversing.creditPaisa)}`}
        url={`${API.repayments}/${reversing.id}`}
        refresh={REFRESH}
        onClose={dismiss}
      />
    )}
    </>
  );
});
