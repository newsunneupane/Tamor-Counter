"use client";

import { useCallback, useState } from "react";
import { ReversalBadge } from "@/client/components/ReversalBadge";
import { ReversalDialog } from "@/client/components/ReversalDialog";
import { Button } from "@/client/components/ui/Button";
import { Badge } from "@/client/components/ui/Badge";
import { DataTable, type Column } from "@/client/components/ui/DataTable";
import { PageHeader } from "@/client/components/ui/PageHeader";
import { useStockMovements } from "@/client/hooks/useInventory";
import { API } from "@/shared/api";
import { formatDateTime } from "@/shared/date";
import { MOVEMENT_LABELS } from "@/shared/inventory";
import { formatQuantity } from "@/shared/quantity";
import type { StockMovementDto } from "@/shared/types";

const COLUMNS: Column<StockMovementDto>[] = [
  {
    header: "Product",
    cell: (movement) => (
      <>
        <p className="font-medium">
          {movement.productName} <ReversalBadge state={movement.reversal} />
        </p>
        <p className="text-slate-500">{formatDateTime(movement.createdAt)}</p>
      </>
    ),
  },
  { header: "Type", cell: (movement) => <Badge>{MOVEMENT_LABELS[movement.movementType]}</Badge> },
  {
    header: "Change",
    cell: ({ quantityChangeMilli: change, unit }) => (
      <Badge tone={change < 0 ? "danger" : "success"}>
        {change > 0 && "+"}
        {formatQuantity(change)} {unit}
      </Badge>
    ),
  },
  {
    header: "Stock after",
    cell: (movement) => (
      <span className="tabular-nums">{formatQuantity(movement.newStockMilli)}</span>
    ),
  },
  { header: "Reason", cell: (movement) => movement.reason },
  { header: "By", cell: (movement) => movement.performedByName },
];

const REFRESH = [API.movements, API.products];

const describe = (movement: StockMovementDto) =>
  `${MOVEMENT_LABELS[movement.movementType]}, ${movement.productName}`;

export function MovementsView() {
  const [page, setPage] = useState(1);
  const [reversing, setReversing] = useState<StockMovementDto | null>(null);
  const list = useStockMovements(page);
  const dismiss = useCallback(() => setReversing(null), []);
  const renderActions = useCallback(
    (movement: StockMovementDto) =>
      movement.canReverse ? (
        <Button variant="ghost" onClick={() => setReversing(movement)}>
          Reverse
        </Button>
      ) : null,
    [],
  );

  return (
    <>
      <PageHeader title="Stock history" description="Every change to stock, newest first" />
      <DataTable
        columns={COLUMNS}
        actions={renderActions}
        list={list}
        emptyText="No stock movements yet."
        onPageChange={setPage}
      />
      {reversing && (
        <ReversalDialog
          title={`Reverse: ${describe(reversing)}`}
          url={`${API.movements}/${reversing.id}`}
          refresh={REFRESH}
          onClose={dismiss}
        />
      )}
    </>
  );
}
