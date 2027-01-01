"use client";

import { memo, useCallback } from "react";
import { Card } from "@/client/components/ui/Card";
import { ErrorMessage } from "@/client/components/ui/ErrorMessage";
import { useCalendarMutations } from "@/client/hooks/useCalendar";
import { useSubmit } from "@/client/hooks/useSubmit";
import { WEEKDAYS } from "@/shared/calendar";

export const WeeklyHolidays = memo(function WeeklyHolidays({ selected }: { selected: number[] }) {
  const { saveWeeklyHolidays } = useCalendarMutations();
  const { submit, isPending, error } = useSubmit(saveWeeklyHolidays);

  const toggle = useCallback(
    (day: number) =>
      submit(
        selected.includes(day) ? selected.filter((d) => d !== day) : [...selected, day],
      ),
    [selected, submit],
  );

  return (
    <Card className="space-y-3 p-4">
      <h2 className="font-semibold">Weekly holidays</h2>
      <div className="flex flex-wrap gap-2">
        {WEEKDAYS.map((name, day) => (
          <button
            key={name}
            type="button"
            disabled={isPending}
            aria-pressed={selected.includes(day)}
            onClick={() => toggle(day)}
            className="min-h-11 min-w-12 rounded-lg border border-slate-200 px-3 text-sm aria-pressed:border-red-200 aria-pressed:bg-red-50 aria-pressed:font-medium aria-pressed:text-red-700 disabled:opacity-50 md:min-h-9"
          >
            {name}
          </button>
        ))}
      </div>
      <ErrorMessage message={error} />
    </Card>
  );
});
