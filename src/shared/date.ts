import { TIMEZONE } from "./constants";

// en-CA formats as YYYY-MM-DD
const businessDateFormat = new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE });
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIMEZONE,
  dateStyle: "medium",
  timeStyle: "short",
});

export const toBusinessDate = (date = new Date()) => businessDateFormat.format(date);
export const formatDateTime = (iso: string) => dateTimeFormat.format(new Date(iso));

const timeFormat = new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, timeStyle: "short" });
export const formatTime = (date: Date) => timeFormat.format(date);

// Nepal has no daylight saving
const UTC_OFFSET = "+05:45";

/** The instants covered by a range of business dates, for filtering timestamps. */
export const dayBounds = (start: string, end: string) => ({
  from: new Date(`${start}T00:00:00.000${UTC_OFFSET}`),
  to: new Date(`${end}T23:59:59.999${UTC_OFFSET}`),
});
