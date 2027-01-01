import { z } from "zod";
import { PAYMENT_METHODS } from "../sale";
import { objectIdSchema, searchSchema } from "./common";

export const createExpenseSchema = z.object({
  categoryId: objectIdSchema,
  description: z.string().trim().min(3, "Description needs at least 3 characters").max(300),
  amountPaisa: z.number().int().positive("Amount must be more than zero").max(1_000_000_000_000),
  paymentMethod: z.enum(PAYMENT_METHODS),
});

const categoryName = z.string().trim().min(2, "Name needs at least 2 characters").max(60);

export const createCategorySchema = z.object({ name: categoryName });
export const updateCategorySchema = z.object({ name: categoryName, isActive: z.boolean() }).partial();

export const listExpensesSchema = searchSchema;

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type ListExpensesInput = z.infer<typeof listExpensesSchema>;
