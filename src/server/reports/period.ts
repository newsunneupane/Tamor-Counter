import { toBusinessDate } from "@/shared/date";
import { formatBs, monthName, monthRange, monthsOfYear, type BsMonth } from "@/shared/nepaliDate";
import type { ReportPeriod } from "@/shared/reports";
import type { ReportQuery } from "@/shared/schemas/report";
import { AppError } from "../http/errors";
import type { DateRange } from "../repositories/reportRepository";

export interface Period extends DateRange {
  label: string;
  /** The BS months of a monthly or yearly report */
  months: BsMonth[];
  customerId: string;
}

const invalid = (message: string) => new AppError(400, "VALIDATION_ERROR", message);

function required<T>(value: T | undefined, name: string): T {
  if (value === undefined) throw invalid(`Choose a ${name}`);
  return value;
}

function datesLabel(start: string, end: string) {
  const bs = start === end ? formatBs(start) : `${formatBs(start)} to ${formatBs(end)}`;
  const ad = start === end ? start : `${start} to ${end}`;
  return `${bs} BS (${ad} AD)`;
}

function dates(start: string, end: string, extra: Partial<Period> = {}): Period {
  if (start > end) throw invalid("The start date is after the end date");
  return { start, end, label: datesLabel(start, end), months: [], customerId: "", ...extra };
}

export function resolvePeriod(kind: ReportPeriod, query: ReportQuery): Period {
  const range = () =>
    dates(required(query.startDate, "start date"), required(query.endDate, "end date"));

  switch (kind) {
    case "range":
    case "today":
      return range();
    case "customer":
      return { ...range(), customerId: required(query.customerId, "customer") };
    case "day": {
      const day = required(query.startDate, "date");
      return dates(day, day);
    }
    case "month": {
      const month = { year: required(query.year, "year"), month: required(query.month, "month") };
      const { start, end } = monthRange(month);
      return dates(start, end, { months: [month], label: `${monthName(month)} BS` });
    }
    case "year": {
      const year = required(query.year, "year");
      const months = monthsOfYear(year, query.yearType);
      const start = monthRange(months[0]).start;
      const end = monthRange(months[11]).end;
      const name =
        query.yearType === "fiscal"
          ? `Fiscal year ${year}/${String(year + 1).slice(-2)}`
          : `Year ${year}`;
      return dates(start, end, { months, label: `${name} BS` });
    }
    case "now": {
      const today = toBusinessDate();
      return dates(today, today, { label: `As of ${datesLabel(today, today)}` });
    }
  }
}
