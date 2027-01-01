"use client";

import { memo, useCallback } from "react";
import { Button } from "@/client/components/ui/Button";
import { SelectField, TextField } from "@/client/components/ui/Field";
import { FormDialog } from "@/client/components/ui/FormDialog";
import { useCalendarMutations } from "@/client/hooks/useCalendar";
import { useSubmit } from "@/client/hooks/useSubmit";
import { DAY_TYPES } from "@/shared/calendar";
import { saveDaySchema } from "@/shared/schemas/calendar";
import type { CalendarDayDto } from "@/shared/types";

const TYPE_LABELS = { HOLIDAY: "Holiday", WORKING_OVERRIDE: "Working day" };

interface Props {
  date: string;
  day?: CalendarDayDto;
  onClose: () => void;
}

export const DayDialog = memo(function DayDialog({ date, day, onClose }: Props) {
  const { saveDay, removeDay } = useCalendarMutations();

  const save = useCallback(
    async (form: FormData) => {
      const result = saveDaySchema.safeParse({
        date,
        dayType: form.get("dayType"),
        title: form.get("title"),
      });
      if (!result.success) throw new Error(result.error.issues[0].message);
      await saveDay(result.data);
    },
    [date, saveDay],
  );
  const remove = useCallback(async () => {
    if (!day) return;
    await removeDay(day.id);
    onClose();
  }, [day, removeDay, onClose]);
  const removal = useSubmit(remove);

  return (
    <FormDialog title={date} onSave={save} onClose={onClose}>
      <SelectField
        label="Mark as"
        name="dayType"
        options={DAY_TYPES}
        optionLabels={TYPE_LABELS}
        defaultValue={day?.dayType ?? "HOLIDAY"}
      />
      <TextField label="Title" name="title" defaultValue={day?.title} required />
      {day && (
        <div className="sm:col-span-2">
          <Button variant="ghost" disabled={removal.isPending} onClick={() => removal.submit()}>
            Remove this mark
          </Button>
          {removal.error && <p className="text-sm text-red-700">{removal.error}</p>}
        </div>
      )}
    </FormDialog>
  );
});
