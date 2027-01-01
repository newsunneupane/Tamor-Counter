import { z } from "zod";
import { PAGE_SIZE } from "../constants";

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const reasonSchema = z
  .string()
  .trim()
  .min(3, "Reason needs at least 3 characters")
  .max(300);
export const reversalSchema = z.object({ reason: reasonSchema });

export const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(PAGE_SIZE),
});

export const searchSchema = pageSchema.extend({
  search: z.string().trim().max(100).default(""),
});

export type PageInput = z.infer<typeof pageSchema>;
