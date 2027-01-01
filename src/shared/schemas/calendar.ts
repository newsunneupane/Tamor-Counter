import { z } from "zod";
import { DAY_TYPES } from "../calendar";

export const monthSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Invalid month"),
});

export const saveDaySchema = z.object({
  date: z.iso.date(),
  dayType: z.enum(DAY_TYPES),
  title: z.string().trim().min(2, "Title needs at least 2 characters").max(80),
});

export const updateSettingsSchema = z
  .object({
    weeklyHolidays: z
      .array(z.number().int().min(0).max(6))
      .max(6, "At least one working day is needed")
      .transform((days) => [...new Set(days)].sort()),
    allowCashierExpenses: z.boolean(),
  })
  .partial();

export type SaveDayInput = z.infer<typeof saveDaySchema>;
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
