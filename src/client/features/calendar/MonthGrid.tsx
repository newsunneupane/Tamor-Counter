import { memo, useMemo } from "react";
import { daysInMonth, isHoliday, WEEKDAYS, weekdayOf } from "@/shared/calendar";
import type { CalendarDayDto, CalendarMonthDto } from "@/shared/types";

interface Props {
  month: string;
  today: string;
  calendar?: CalendarMonthDto;
  onSelect?: (date: string, day?: CalendarDayDto) => void;
}

export const MonthGrid = memo(function MonthGrid({ month, today, calendar, onSelect }: Props) {
  const cells = useMemo(() => {
    const marked = new Map(calendar?.days.map((day) => [day.date, day]));
    return daysInMonth(month).map((date) => {
      const day = marked.get(date);
      const holiday = isHoliday(date, calendar?.weeklyHolidays ?? [], day?.dayType);
      return { date, day, holiday };
    });
  }, [month, calendar]);

  return (
    <div className="grid grid-cols-7 gap-1">
      {WEEKDAYS.map((name) => (
        <div key={name} className="py-1 text-center text-xs font-medium text-slate-500">
          {name}
        </div>
      ))}
      {cells.map(({ date, day, holiday }, index) => (
        <button
          key={date}
          type="button"
          disabled={!onSelect}
          onClick={() => onSelect?.(date, day)}
          style={index === 0 ? { gridColumnStart: weekdayOf(date) + 1 } : undefined}
          aria-label={`${date}${holiday ? ", holiday" : ""}${day ? `, ${day.title}` : ""}`}
          aria-current={date === today ? "date" : undefined}
          className={`flex min-h-14 min-w-0 flex-col items-center gap-0.5 rounded-lg border p-1 text-sm enabled:hover:border-emerald-600 aria-[current=date]:ring-2 aria-[current=date]:ring-emerald-600 md:min-h-20 ${holiday ? "border-red-100 bg-red-50 text-red-700" : "border-slate-100 bg-white"}`}
        >
          <span className="font-medium">{Number(date.slice(-2))}</span>
          {day && <span className="w-full truncate text-[10px] md:text-xs">{day.title}</span>}
        </button>
      ))}
    </div>
  );
});
