"use client";

import { useCallback, useState, type FormEvent } from "react";
import { ApiError } from "@/client/api/httpClient";
import { Button } from "@/client/components/ui/Button";
import { Card } from "@/client/components/ui/Card";
import { ErrorMessage } from "@/client/components/ui/ErrorMessage";
import { CheckboxField, TextField } from "@/client/components/ui/Field";
import { useDaybookMutations } from "@/client/hooks/useDaybook";
import { useSubmit } from "@/client/hooks/useSubmit";
import { ACCOUNT_LABELS } from "@/shared/daybook";
import { openDaybookSchema } from "@/shared/schemas/daybook";
import type { ActiveDaybookDto } from "@/shared/types";
import { amount, parseWith, text } from "./forms";

const OPENING_ACCOUNTS = ["cashPaisa", "qrPaisa", "bankPaisa"] as const;

export function OpenDaybookCard({ active }: { active: ActiveDaybookDto }) {
  const { openDaybook } = useDaybookMutations();
  const [needsConfirm, setNeedsConfirm] = useState(active.isTodayHoliday);

  const open = useCallback(
    async (form: FormData) => {
      const openingBalances = active.needsOpeningBalances
        ? Object.fromEntries(
            OPENING_ACCOUNTS.map((key) => [key, amount(form, key, ACCOUNT_LABELS[key])]),
          )
        : undefined;
      const input = parseWith(openDaybookSchema, {
        businessDate: text(form, "businessDate"),
        confirmHolidayOverride: form.has("confirmHoliday"),
        openingBalances,
      });
      try {
        await openDaybook(input);
      } catch (error) {
        if (error instanceof ApiError && error.code === "HOLIDAY_CONFIRMATION_REQUIRED") {
          setNeedsConfirm(true);
        }
        throw error;
      }
    },
    [active.needsOpeningBalances, openDaybook],
  );
  const { submit, isPending, error } = useSubmit(open);

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      submit(new FormData(event.currentTarget));
    },
    [submit],
  );

  return (
    <Card className="max-w-lg p-5">
      <form method="post" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <h2 className="font-semibold">Open a daybook</h2>
          <p className="text-sm text-slate-500">
            {active.needsOpeningBalances
              ? "This is the first day, so enter what you are starting with."
              : "Balances carry forward from the last closed day."}
          </p>
        </div>
        <TextField
          label="Business date"
          name="businessDate"
          type="date"
          defaultValue={active.today}
          max={active.today}
          required
        />
        {active.needsOpeningBalances &&
          OPENING_ACCOUNTS.map((key) => (
            <TextField
              key={key}
              label={`${ACCOUNT_LABELS[key]} (NPR)`}
              name={key}
              inputMode="decimal"
              defaultValue="0"
              required
            />
          ))}
        {needsConfirm && (
          <CheckboxField label="This is a holiday. Open anyway." name="confirmHoliday" />
        )}
        <ErrorMessage message={error} />
        <Button type="submit" disabled={isPending} className="w-full">
          {isPending ? "Opening..." : "Open daybook"}
        </Button>
      </form>
    </Card>
  );
}
