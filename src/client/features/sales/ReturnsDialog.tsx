"use client";

import { memo, useCallback, useState } from "react";
import { ReversalBadge } from "@/client/components/ReversalBadge";
import { ReversalDialog } from "@/client/components/ReversalDialog";
import { Button } from "@/client/components/ui/Button";
import { Dialog } from "@/client/components/ui/Dialog";
import { ErrorMessage } from "@/client/components/ui/ErrorMessage";
import { useSaleReturns } from "@/client/hooks/useSales";
import { API } from "@/shared/api";
import { formatMoney } from "@/shared/money";
import type { SaleDto, SaleReturnDto } from "@/shared/types";

const REFRESH = [API.sales, API.products, API.customers, API.daybooks, API.movements];

export const ReturnsDialog = memo(function ReturnsDialog({
  sale,
  canReverse,
  onClose,
}: {
  sale: SaleDto;
  canReverse: boolean;
  onClose: () => void;
}) {
  const { data, error } = useSaleReturns(sale.id);
  const [undoing, setUndoing] = useState<SaleReturnDto | null>(null);
  const dismiss = useCallback(() => setUndoing(null), []);

  return (
    <>
      <Dialog title={`Returns on ${sale.saleNumber}`} onClose={onClose}>
        <div className="space-y-3 p-5 text-sm">
          <ErrorMessage message={error?.message} />
          {data?.returns.length === 0 && <p className="text-slate-500">No returns on this sale.</p>}
          <ul className="divide-y divide-slate-100">
            {data?.returns.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="font-medium">
                    {item.returnNumber} <ReversalBadge state={item.reversal} />
                  </p>
                  <p className="break-words text-slate-500">
                    {item.summary} · {formatMoney(item.refundAmountPaisa)} · {item.reason}
                  </p>
                </div>
                {canReverse && !item.reversal && (
                  <Button variant="ghost" onClick={() => setUndoing(item)}>
                    Reverse
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </Dialog>
      {undoing && (
        <ReversalDialog
          title={`Reverse ${undoing.returnNumber}`}
          url={`${API.returns}/${undoing.id}`}
          refresh={REFRESH}
          onClose={dismiss}
        />
      )}
    </>
  );
});
