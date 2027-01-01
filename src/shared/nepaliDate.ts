import NepaliDateModule from "nepali-date-converter";
import { formatTime, toBusinessDate } from "./date";

// The package is CommonJS, so some loaders wrap the class in another `default`
const NepaliDate =
  (NepaliDateModule as unknown as { default?: typeof NepaliDateModule }).default ??
  NepaliDateModule;

/** The range the conversion tables cover. */
export const MIN_BS_YEAR = 2000;
export const MAX_BS_YEAR = 2089;

export const BS_MONTHS = [
  "Baisakh",
  "Jestha",
  "Ashadh",
  "Shrawan",
  "Bhadra",
  "Ashwin",
  "Kartik",
  "Mangsir",
  "Poush",
  "Magh",
  "Falgun",
  "Chaitra",
] as const;

export const YEAR_TYPES = ["fiscal", "calendar"] as const;
export type YearType = (typeof YEAR_TYPES)[number];

/** The fiscal year starts on 1 Shrawan. */
const FISCAL_START_MONTH = 4;

export interface BsDate {
  year: number;
  /** 1 to 12 */
  month: number;
  day: number;
}

export interface BsMonth {
  year: number;
  month: number;
}

const pad = (value: number) => String(value).padStart(2, "0");

const addDays = (date: string, days: number) => {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
};

/** Takes an AD business date (YYYY-MM-DD). */
export function toBs(date: string): BsDate {
  const [year, month, day] = date.split("-").map(Number);
  const bs = new NepaliDate(new Date(year, month - 1, day)).getBS();
  return { year: bs.year, month: bs.month + 1, day: bs.date };
}

/** Returns the AD business date (YYYY-MM-DD). */
export function toAd({ year, month, day }: BsDate) {
  const ad = new NepaliDate(year, month - 1, day).toJsDate();
  return `${ad.getFullYear()}-${pad(ad.getMonth() + 1)}-${pad(ad.getDate())}`;
}

export function formatBs(date: string) {
  const { year, month, day } = toBs(date);
  return `${year}-${pad(month)}-${pad(day)}`;
}

export const formatBsDateTime = (iso: string) => {
  const date = new Date(iso);
  return `${formatBs(toBusinessDate(date))} ${formatTime(date)}`;
};

export const monthName = ({ year, month }: BsMonth) => `${BS_MONTHS[month - 1]} ${year}`;

const nextMonth = ({ year, month }: BsMonth): BsMonth =>
  month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };

export function monthRange(month: BsMonth) {
  return {
    start: toAd({ ...month, day: 1 }),
    end: addDays(toAd({ ...nextMonth(month), day: 1 }), -1),
  };
}

export const daysInBsMonth = (month: BsMonth) => toBs(monthRange(month).end).day;

/** The twelve months of a fiscal (Shrawan to Ashadh) or calendar (Baisakh to Chaitra) year. */
export function monthsOfYear(year: number, type: YearType): BsMonth[] {
  const months: BsMonth[] = [
    { year, month: type === "fiscal" ? FISCAL_START_MONTH : 1 },
  ];
  while (months.length < 12) months.push(nextMonth(months[months.length - 1]));
  return months;
}

export const fiscalYearOf = ({ year, month }: BsMonth) =>
  month >= FISCAL_START_MONTH ? year : year - 1;
