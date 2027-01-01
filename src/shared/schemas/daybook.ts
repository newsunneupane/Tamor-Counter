import { z } from "zod";
import { CASH_MOVEMENT_TYPES } from "../daybook";
import { pageSchema } from "./common";

const amountSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);

export const openDaybookSchema = z.object({
  businessDate: z.iso.date("Choose a valid date"),
  confirmHolidayOverride: z.boolean().default(false),
  openingBalances: z
    .object({ cashPaisa: amountSchema, qrPaisa: amountSchema, bankPaisa: amountSchema })
    .optional(),
});

export const closeDaybookSchema = z.object({
  actualCashCountedPaisa: amountSchema,
  varianceNotes: z.string().trim().max(500).default(""),
});

export const reopenDaybookSchema = z.object({
  reason: z.string().trim().min(3, "Reason needs at least 3 characters").max(300),
});

export const createCashMovementSchema = z.object({
  movementType: z.enum(CASH_MOVEMENT_TYPES),
  amountPaisa: amountSchema.positive("Amount must be more than zero"),
  referenceNumber: z.string().trim().max(60).default(""),
  notes: z.string().trim().min(3, "Note needs at least 3 characters").max(300),
});

export const listDaybooksSchema = pageSchema;
export const listCashMovementsSchema = pageSchema.extend({
  daybookId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid id"),
});

export type OpenDaybookInput = z.infer<typeof openDaybookSchema>;
export type CloseDaybookInput = z.infer<typeof closeDaybookSchema>;
export type ReopenDaybookInput = z.infer<typeof reopenDaybookSchema>;
export type CreateCashMovementInput = z.infer<typeof createCashMovementSchema>;
export type ListDaybooksInput = z.infer<typeof listDaybooksSchema>;
export type ListCashMovementsInput = z.infer<typeof listCashMovementsSchema>;
