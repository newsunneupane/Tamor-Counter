import { z } from "zod";
import { MAX_BS_YEAR, MIN_BS_YEAR, YEAR_TYPES } from "../nepaliDate";
import { EXPORT_FORMATS } from "../reports";
import { objectIdSchema } from "./common";

const date = z.iso.date("Use a valid date");

export const reportQuerySchema = z.object({
  format: z.enum(["json", ...EXPORT_FORMATS]).default("json"),
  startDate: date.optional(),
  endDate: date.optional(),
  year: z.coerce.number().int().min(MIN_BS_YEAR).max(MAX_BS_YEAR).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  yearType: z.enum(YEAR_TYPES).default("fiscal"),
  customerId: objectIdSchema.optional(),
});

export type ReportQuery = z.infer<typeof reportQuerySchema>;
