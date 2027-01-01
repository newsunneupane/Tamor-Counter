"use client";

import { memo, useCallback, useMemo, type ChangeEvent } from "react";
import { SelectField } from "@/client/components/ui/Field";
import { BS_MONTHS, daysInBsMonth, toAd, toBs, type BsMonth } from "@/shared/nepaliDate";

const YEARS_BACK = 5;

const numbers = (from: number, count: number) =>
  Array.from({ length: count }, (_, index) => String(from + index));

export const MONTH_OPTIONS = numbers(1, 12);
export const MONTH_LABELS = Object.fromEntries(BS_MONTHS.map((name, i) => [String(i + 1), name]));

/** The years worth reporting on, newest last. */
export const yearOptions = (currentYear: number) =>
  numbers(currentYear - YEARS_BACK, YEARS_BACK + 1);

interface Props {
  label: string;
  /** AD business date */
  value: string;
  currentYear: number;
  onChange: (value: string) => void;
}

export const BsDateField = memo(function BsDateField({ label, value, currentYear, onChange }: Props) {
  const date = useMemo(() => toBs(value), [value]);
  const days = useMemo(() => numbers(1, daysInBsMonth(date as BsMonth)), [date]);
  const years = useMemo(() => yearOptions(currentYear), [currentYear]);

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => {
      const next = { ...date, [event.target.name]: Number(event.target.value) };
      onChange(toAd({ ...next, day: Math.min(next.day, daysInBsMonth(next)) }));
    },
    [date, onChange],
  );

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-semibold text-slate-700">{label}</legend>
      <div className="grid grid-cols-[1fr_1.4fr_0.8fr] gap-2">
        <SelectField label="Year" name="year" value={date.year} options={years} onChange={handleChange} />
        <SelectField
          label="Month"
          name="month"
          value={date.month}
          options={MONTH_OPTIONS}
          optionLabels={MONTH_LABELS}
          onChange={handleChange}
        />
        <SelectField label="Day" name="day" value={date.day} options={days} onChange={handleChange} />
      </div>
    </fieldset>
  );
});
