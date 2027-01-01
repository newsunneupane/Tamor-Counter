import { z } from "zod";
import { MANUAL_MOVEMENT_TYPES } from "../inventory";
import { MAX_QUANTITY_MILLI } from "../quantity";
import { objectIdSchema, pageSchema } from "./common";

export const createMovementSchema = z
  .object({
    productId: objectIdSchema,
    movementType: z.enum(MANUAL_MOVEMENT_TYPES),
    quantityMilli: z.number().int().min(-MAX_QUANTITY_MILLI).max(MAX_QUANTITY_MILLI),
    reason: z.string().trim().min(3, "Reason needs at least 3 characters").max(300),
  })
  .refine((m) => m.quantityMilli !== 0, {
    path: ["quantityMilli"],
    message: "Quantity cannot be zero",
  })
  .refine((m) => m.movementType === "STOCK_ADJUSTMENT" || m.quantityMilli > 0, {
    path: ["quantityMilli"],
    message: "Quantity must be positive",
  });

export const listMovementsSchema = pageSchema.extend({
  productId: objectIdSchema.optional(),
});

export type CreateMovementInput = z.infer<typeof createMovementSchema>;
export type ListMovementsInput = z.infer<typeof listMovementsSchema>;
