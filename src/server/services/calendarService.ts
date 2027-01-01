import type { SaveDayInput, UpdateSettingsInput } from "@/shared/schemas/calendar";
import type { CalendarDayDto, CalendarMonthDto } from "@/shared/types";
import { withTransaction } from "../db/transaction";
import { notFound } from "../http/errors";
import { auditRepository, type Actor } from "../repositories/auditRepository";
import { calendarRepository, type CalendarDayRecord } from "../repositories/calendarRepository";
import { settingsRepository } from "../repositories/settingsRepository";

const toDayDto = ({ _id, date, dayType, title }: CalendarDayRecord): CalendarDayDto => ({
  id: _id.toString(),
  date,
  dayType,
  title,
});

export const calendarService = {
  async month(month: string): Promise<CalendarMonthDto> {
    const [{ weeklyHolidays }, days] = await Promise.all([
      settingsRepository.get(),
      calendarRepository.findByMonth(month),
    ]);
    return { weeklyHolidays, days: days.map(toDayDto) };
  },

  async saveDay(input: SaveDayInput, actor: Actor) {
    return withTransaction(async (session) => {
      const day = toDayDto(
        await calendarRepository.save({ ...input, createdBy: actor.id }, session),
      );
      await auditRepository.record(
        actor,
        { action: "CALENDAR_DAY_SAVED", entityType: "CalendarDay", entityId: day.id, newValues: day },
        session,
      );
      return day;
    });
  },

  async removeDay(id: string, actor: Actor) {
    return withTransaction(async (session) => {
      const removed = await calendarRepository.remove(id, session);
      if (!removed) throw notFound("Calendar day");
      await auditRepository.record(
        actor,
        {
          action: "CALENDAR_DAY_REMOVED",
          entityType: "CalendarDay",
          entityId: id,
          previousValues: toDayDto(removed),
        },
        session,
      );
      return { id };
    });
  },

  async updateSettings(input: UpdateSettingsInput, actor: Actor) {
    return withTransaction(async (session) => {
      const before = await settingsRepository.get(session);
      await settingsRepository.save(input, session);
      await auditRepository.record(
        actor,
        {
          action: "SETTINGS_UPDATED",
          entityType: "SystemSettings",
          // The settings document is a singleton, so the log points at who changed it
          entityId: actor.id,
          previousValues: before,
          newValues: input,
        },
        session,
      );
      return { ...before, ...input };
    });
  },
};
