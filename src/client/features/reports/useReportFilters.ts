"use client";

import { useCallback, useMemo, useState } from "react";
import type { ListParams } from "@/shared/api";
import { toBusinessDate } from "@/shared/date";
import { fiscalYearOf, monthRange, toBs, type YearType } from "@/shared/nepaliDate";
import type { ReportPeriod } from "@/shared/reports";
import type { CustomerDto } from "@/shared/types";

export interface ReportFilters {
  startDate: string;
  endDate: string;
  year: number;
  month: number;
  yearType: YearType;
  customer: CustomerDto | null;
}

function initialFilters(period: ReportPeriod): ReportFilters {
  const today = toBusinessDate();
  const bs = toBs(today);
  const startsToday = period === "today" || period === "day";
  return {
    startDate: startsToday ? today : monthRange(bs).start,
    endDate: today,
    year: period === "year" ? fiscalYearOf(bs) : bs.year,
    month: bs.month,
    yearType: "fiscal",
    customer: null,
  };
}

/** The API parameters for a period, or null while a choice is still missing. */
function toParams(period: ReportPeriod, filters: ReportFilters): ListParams | null {
  const { startDate, endDate, year, month, yearType, customer } = filters;
  switch (period) {
    case "range":
    case "today":
      return { startDate, endDate };
    case "customer":
      return customer && { startDate, endDate, customerId: customer.id };
    case "day":
      return { startDate };
    case "month":
      return { year, month };
    case "year":
      return { year, yearType };
    case "now":
      return {};
  }
}

export function useReportFilters(period: ReportPeriod) {
  const [filters, setFilters] = useState(() => initialFilters(period));
  const params = useMemo(() => toParams(period, filters), [period, filters]);
  const update = useCallback(
    (changes: Partial<ReportFilters>) => setFilters((current) => ({ ...current, ...changes })),
    [],
  );
  return { filters, params, update };
}
