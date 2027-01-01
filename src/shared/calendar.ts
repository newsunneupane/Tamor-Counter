export const DAY_TYPES = ["HOLIDAY", "WORKING_OVERRIDE"] as const;
export type DayType = (typeof DAY_TYPES)[number];

/** 0 = Sunday ... 6 = Saturday */
export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const DEFAULT_WEEKLY_HOLIDAYS = [6];

export const weekdayOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

export function isHoliday(
  date: string,
  weeklyHolidays: readonly number[],
  dayType?: DayType | null,
) {
  if (dayType) return dayType === "HOLIDAY";
  return weeklyHolidays.includes(weekdayOf(date));
}

export function daysInMonth(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const count = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}

export function shiftMonth(month: string, by: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber - 1 + by, 1)).toISOString().slice(0, 7);
}
