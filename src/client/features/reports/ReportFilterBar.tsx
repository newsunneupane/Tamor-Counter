"use client";

import { memo, useCallback, useMemo, type ChangeEvent } from "react";
import { Card } from "@/client/components/ui/Card";
import { SelectField } from "@/client/components/ui/Field";
import { CustomerPicker } from "@/client/features/counter/CustomerPicker";
import { toBusinessDate } from "@/shared/date";
import { toBs, YEAR_TYPES } from "@/shared/nepaliDate";
import type { ReportPeriod } from "@/shared/reports";
import type { CustomerDto } from "@/shared/types";
import { BsDateField, MONTH_LABELS, MONTH_OPTIONS, yearOptions } from "./BsDateField";
import type { ReportFilters } from "./useReportFilters";

const YEAR_TYPE_LABELS = {
  fiscal: "Fiscal (Shrawan to Ashadh)",
  calendar: "Calendar (Baisakh to Chaitra)",
};

interface Props {
  period: ReportPeriod;
  filters: ReportFilters;
  onChange: (changes: Partial<ReportFilters>) => void;
}

export const ReportFilterBar = memo(function ReportFilterBar({ period, filters, onChange }: Props) {
  const currentYear = useMemo(() => toBs(toBusinessDate()).year, []);
  const years = useMemo(() => yearOptions(currentYear), [currentYear]);

  const setStart = useCallback((startDate: string) => onChange({ startDate }), [onChange]);
  const setEnd = useCallback((endDate: string) => onChange({ endDate }), [onChange]);
  const setCustomer = useCallback(
    (customer: CustomerDto | null) => onChange({ customer }),
    [onChange],
  );
  const setChoice = useCallback(
    ({ target }: ChangeEvent<HTMLSelectElement>) =>
      onChange({
        [target.name]: target.name === "yearType" ? target.value : Number(target.value),
      }),
    [onChange],
  );

  if (period === "now") return null;
  const hasRange = period === "range" || period === "today" || period === "customer";

  return (
    <Card className="grid gap-4 p-4 md:grid-cols-2">
      {period === "customer" && (
        <div className="md:col-span-2">
          <CustomerPicker
            customer={filters.customer}
            onChange={setCustomer}
            label="Find a customer"
            includeInactive
          />
        </div>
      )}
      {(hasRange || period === "day") && (
        <BsDateField
          label={hasRange ? "From" : "Date"}
          value={filters.startDate}
          currentYear={currentYear}
          onChange={setStart}
        />
      )}
      {hasRange && (
        <BsDateField label="To" value={filters.endDate} currentYear={currentYear} onChange={setEnd} />
      )}
      {(period === "month" || period === "year") && (
        <SelectField label="Year" name="year" value={filters.year} options={years} onChange={setChoice} />
      )}
      {period === "month" && (
        <SelectField
          label="Month"
          name="month"
          value={filters.month}
          options={MONTH_OPTIONS}
          optionLabels={MONTH_LABELS}
          onChange={setChoice}
        />
      )}
      {period === "year" && (
        <SelectField
          label="Year runs"
          name="yearType"
          value={filters.yearType}
          options={YEAR_TYPES}
          optionLabels={YEAR_TYPE_LABELS}
          onChange={setChoice}
        />
      )}
    </Card>
  );
});
