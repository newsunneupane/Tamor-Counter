"use client";

import { ErrorMessage } from "@/client/components/ui/ErrorMessage";
import { PageHeader } from "@/client/components/ui/PageHeader";
import { useActiveDaybook } from "@/client/hooks/useDaybook";
import { formatMoney } from "@/shared/money";
import { ActiveDaybook } from "./ActiveDaybook";
import { DaybookHistory } from "./DaybookHistory";
import { OpenDaybookCard } from "./OpenDaybookCard";

export function DaybookView() {
  const { active, error } = useActiveDaybook();

  return (
    <>
      <PageHeader title="Daybook" description="The shared ledger for the business day" />
      <ErrorMessage message={error?.message} />
      {active?.daybook && active.balances && (
        <>
          {active.activity && (
            <p className="text-sm text-slate-600">
              {active.activity.salesCount} sales totalling{" "}
              <strong>{formatMoney(active.activity.salesTotalPaisa)}</strong>, including{" "}
              {formatMoney(active.activity.creditSalesPaisa)} on credit. Repayments:{" "}
              {formatMoney(active.activity.repaymentsPaisa)}. Returns:{" "}
              {formatMoney(active.activity.returnsPaisa)}. Expenses:{" "}
              {formatMoney(active.activity.expensesPaisa)}.
            </p>
          )}
          <ActiveDaybook daybook={active.daybook} balances={active.balances} />
        </>
      )}
      {active && !active.daybook && <OpenDaybookCard active={active} />}
      <DaybookHistory />
    </>
  );
}
