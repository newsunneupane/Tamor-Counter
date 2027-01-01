"use client";

import { memo, useCallback, useState } from "react";
import { Badge } from "@/client/components/ui/Badge";
import { Button } from "@/client/components/ui/Button";
import { DataTable, type Column } from "@/client/components/ui/DataTable";
import { Dialog } from "@/client/components/ui/Dialog";
import { TextField } from "@/client/components/ui/Field";
import { FormDialog } from "@/client/components/ui/FormDialog";
import { useDaybookMutations, useDaybooks } from "@/client/hooks/useDaybook";
import { formatMoney } from "@/shared/money";
import { reopenDaybookSchema } from "@/shared/schemas/daybook";
import type { DaybookDto } from "@/shared/types";
import { CashMovementList } from "./CashMovementList";
import { parseWith, text } from "./forms";

const money = (paisa: number | undefined) =>
  paisa === undefined ? "-" : <span className="tabular-nums">{formatMoney(paisa)}</span>;

const COLUMNS: Column<DaybookDto>[] = [
  {
    header: "Date",
    cell: (day) => (
      <p className="font-medium">
        {day.businessDate} {day.isExceptionalHolidayOpen && <Badge tone="warning">Holiday</Badge>}
      </p>
    ),
  },
  { header: "Opening cash", cell: (day) => money(day.opening.cashPaisa) },
  { header: "Counted cash", cell: (day) => money(day.closing?.actualCashCountedPaisa) },
  {
    header: "Difference",
    cell: ({ closing }) => {
      if (!closing) return "-";
      const variance = closing.cashVariancePaisa;
      return (
        <Badge tone={variance === 0 ? "success" : "danger"}>
          {variance === 0
            ? "Balanced"
            : `${variance < 0 ? "Short" : "Excess"} ${formatMoney(Math.abs(variance))}`}
        </Badge>
      );
    },
  },
  { header: "Notes", cell: (day) => day.closing?.varianceNotes ?? "-" },
];

const ReopenDialog = memo(function ReopenDialog({
  daybook,
  onClose,
}: {
  daybook: DaybookDto;
  onClose: () => void;
}) {
  const { reopenDaybook } = useDaybookMutations();
  const save = useCallback(
    (form: FormData) =>
      reopenDaybook(
        daybook.id,
        parseWith(reopenDaybookSchema, { reason: text(form, "reason") }).reason,
      ),
    [daybook.id, reopenDaybook],
  );

  return (
    <FormDialog
      title={`Reopen ${daybook.businessDate}`}
      submitLabel="Reopen"
      onSave={save}
      onClose={onClose}
    >
      <TextField label="Reason" name="reason" required />
    </FormDialog>
  );
});

export function DaybookHistory() {
  const [page, setPage] = useState(1);
  const [reopening, setReopening] = useState<DaybookDto | null>(null);
  const list = useDaybooks(page);
  const [viewing, setViewing] = useState<DaybookDto | null>(null);
  const closeDialog = useCallback(() => setReopening(null), []);
  const closeTransfers = useCallback(() => setViewing(null), []);

  // Only the newest daybook can be reopened, otherwise later opening balances would be wrong
  const latestId = page === 1 ? list.items?.[0]?.id : undefined;
  const renderActions = useCallback(
    (day: DaybookDto) => (
      <>
        <Button variant="ghost" onClick={() => setViewing(day)}>
          Transfers
        </Button>
        {day.id === latestId && day.status === "CLOSED" && (
          <Button variant="secondary" onClick={() => setReopening(day)}>
            Reopen
          </Button>
        )}
      </>
    ),
    [latestId],
  );

  return (
    <section className="space-y-3">
      <h2 className="font-semibold">All days</h2>
      <DataTable
        columns={COLUMNS}
        actions={renderActions}
        list={list}
        emptyText="No daybooks yet."
        onPageChange={setPage}
      />
      {reopening && <ReopenDialog daybook={reopening} onClose={closeDialog} />}
      {viewing && (
        <Dialog title={`Transfers on ${viewing.businessDate}`} onClose={closeTransfers}>
          <div className="p-3">
            <CashMovementList daybookId={viewing.id} />
          </div>
        </Dialog>
      )}
    </section>
  );
}
