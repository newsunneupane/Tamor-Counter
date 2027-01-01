"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useState } from "react";
import { Button } from "@/client/components/ui/Button";
import { Card } from "@/client/components/ui/Card";
import { ErrorMessage } from "@/client/components/ui/ErrorMessage";
import { PageHeader } from "@/client/components/ui/PageHeader";
import { useCalendar } from "@/client/hooks/useCalendar";
import { shiftMonth } from "@/shared/calendar";
import type { CalendarDayDto } from "@/shared/types";
import { DayDialog } from "./DayDialog";
import { MonthGrid } from "./MonthGrid";
import { WeeklyHolidays } from "./WeeklyHolidays";

export function CalendarView({ today, canEdit }: { today: string; canEdit: boolean }) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState<{ date: string; day?: CalendarDayDto } | null>(null);
  const { calendar, error } = useCalendar(month);

  const select = useCallback(
    (date: string, day?: CalendarDayDto) => setSelected({ date, day }),
    [],
  );
  const closeDialog = useCallback(() => setSelected(null), []);

  return (
    <>
      <PageHeader
        title="Calendar"
        description={canEdit ? "Tap a day to mark a holiday or working day" : "Holidays"}
      />
      <ErrorMessage message={error?.message} />
      <Card className="max-w-3xl space-y-3 p-3 md:p-4">
        <div className="flex items-center justify-between">
          <Button variant="ghost" aria-label="Previous month" onClick={() => setMonth((m) => shiftMonth(m, -1))}>
            <ChevronLeft className="size-4" />
          </Button>
          <h2 className="font-semibold tabular-nums">{month}</h2>
          <Button variant="ghost" aria-label="Next month" onClick={() => setMonth((m) => shiftMonth(m, 1))}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <MonthGrid
          month={month}
          today={today}
          calendar={calendar}
          onSelect={canEdit ? select : undefined}
        />
      </Card>
      {canEdit && calendar && <WeeklyHolidays selected={calendar.weeklyHolidays} />}
      {selected && <DayDialog date={selected.date} day={selected.day} onClose={closeDialog} />}
    </>
  );
}
