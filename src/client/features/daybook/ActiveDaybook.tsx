"use client";

import { ArrowLeftRight, Lock } from "lucide-react";
import { useCallback, useState } from "react";
import { Button } from "@/client/components/ui/Button";
import { ErrorMessage } from "@/client/components/ui/ErrorMessage";
import { useDaybookMutations } from "@/client/hooks/useDaybook";
import { useSubmit } from "@/client/hooks/useSubmit";
import type { Balances } from "@/shared/daybook";
import type { ActiveDaybookDto } from "@/shared/types";
import { BalanceCards } from "./BalanceCards";
import { CashMovementDialog } from "./CashMovementDialog";
import { CashMovementList } from "./CashMovementList";
import { CloseDaybookDialog } from "./CloseDaybookDialog";

interface Props {
  daybook: NonNullable<ActiveDaybookDto["daybook"]>;
  balances: Balances;
}

export function ActiveDaybook({ daybook, balances }: Props) {
  const { startClosing, cancelClosing } = useDaybookMutations();
  const start = useSubmit(startClosing);
  const cancel = useSubmit(cancelClosing);
  const [dialog, setDialog] = useState<"move" | "close" | null>(null);
  const dismiss = useCallback(() => setDialog(null), []);
  const isClosing = daybook.status === "CLOSING";

  return (
    <>
      <BalanceCards balances={balances} />
      <div className="flex flex-wrap gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">
        {isClosing ? (
          <>
            <Button onClick={() => setDialog("close")}>Count cash and close</Button>
            <Button
              variant="secondary"
              disabled={cancel.isPending}
              onClick={() => cancel.submit(daybook.id)}
            >
              Cancel closing
            </Button>
          </>
        ) : (
          <>
            <Button onClick={() => setDialog("move")}>
              <ArrowLeftRight aria-hidden className="size-4" />
              Move money
            </Button>
            <Button
              variant="secondary"
              disabled={start.isPending}
              onClick={() => start.submit(daybook.id)}
            >
              <Lock aria-hidden className="size-4" />
              Start closing
            </Button>
          </>
        )}
      </div>
      <ErrorMessage message={start.error ?? cancel.error} />
      <CashMovementList daybookId={daybook.id} />
      {dialog === "move" && <CashMovementDialog onClose={dismiss} />}
      {dialog === "close" && (
        <CloseDaybookDialog
          daybookId={daybook.id}
          expectedCashPaisa={balances.cashPaisa}
          onClose={dismiss}
        />
      )}
    </>
  );
}
