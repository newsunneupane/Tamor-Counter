"use client";

import { memo, useCallback, useState } from "react";
import { ReversalBadge } from "@/client/components/ReversalBadge";
import { ReversalDialog } from "@/client/components/ReversalDialog";
import { Button } from "@/client/components/ui/Button";
import { DataTable, type Column } from "@/client/components/ui/DataTable";
import { useCashMovements, useOpenDaybookId } from "@/client/hooks/useDaybook";
import { API } from "@/shared/api";
import { CASH_MOVEMENT_LABELS } from "@/shared/daybook";
import { formatDateTime } from "@/shared/date";
import { formatMoney } from "@/shared/money";
import type { CashMovementDto } from "@/shared/types";

const COLUMNS: Column<CashMovementDto>[] = [
  {
    header: "Movement",
    cell: (movement) => (
      <>
        <p className="font-medium">
          {CASH_MOVEMENT_LABELS[movement.movementType]} <ReversalBadge state={movement.reversal} />
        </p>
        <p className="text-slate-500">{formatDateTime(movement.createdAt)}</p>
      </>
    ),
  },
  {
    header: "Amount",
    cell: (movement) => <span className="tabular-nums">{formatMoney(movement.amountPaisa)}</span>,
  },
  {
    header: "Note",
    cell: ({ notes, referenceNumber }) =>
      referenceNumber ? `${notes} (${referenceNumber})` : notes,
  },
  { header: "By", cell: (movement) => movement.recordedByName },
];

const REFRESH = [API.cashMovements, API.daybooks];

export const CashMovementList = memo(function CashMovementList({
  daybookId,
}: {
  daybookId: string;
}) {
  const [page, setPage] = useState(1);
  const [reversing, setReversing] = useState<CashMovementDto | null>(null);
  const list = useCashMovements(daybookId, page);
  const openDaybookId = useOpenDaybookId();
  const dismiss = useCallback(() => setReversing(null), []);
  const renderActions = useCallback(
    (movement: CashMovementDto) =>
      !movement.reversal && openDaybookId ? (
        <Button variant="ghost" onClick={() => setReversing(movement)}>
          Reverse
        </Button>
      ) : null,
    [openDaybookId],
  );

  return (
    <>
      <DataTable
        columns={COLUMNS}
        actions={renderActions}
        list={list}
        emptyText="No money moved on this day."
        onPageChange={setPage}
      />
      {reversing && (
        <ReversalDialog
          title={`Reverse: ${CASH_MOVEMENT_LABELS[reversing.movementType]}`}
          url={`${API.cashMovements}/${reversing.id}`}
          refresh={REFRESH}
          onClose={dismiss}
        />
      )}
    </>
  );
});
