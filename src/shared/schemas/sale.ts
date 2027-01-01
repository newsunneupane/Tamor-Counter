import { z } from "zod";
import { MAX_QUANTITY_MILLI } from "../quantity";
import { PAYMENT_METHODS } from "../sale";
import { objectIdSchema, reasonSchema, reversalSchema, searchSchema } from "./common";

const amountSchema = z.number().int().min(0).max(1_000_000_000_000);

export const createSaleSchema = z
  .object({
    customerId: objectIdSchema.nullable().default(null),
    items: z
      .array(
        z.object({
          productId: objectIdSchema,
          quantityMilli: z.number().int().positive("Quantity must be above zero").max(MAX_QUANTITY_MILLI),
          actualSellingPricePaisa: amountSchema,
        }),
      )
      .min(1, "Add at least one product")
      .max(100),
    discountPaisa: amountSchema.default(0),
    payments: z
      .array(
        z.object({
          method: z.enum(PAYMENT_METHODS),
          amountPaisa: amountSchema.positive(),
          referenceNumber: z.string().trim().max(60).default(""),
        }),
      )
      .max(PAYMENT_METHODS.length)
      .refine((legs) => new Set(legs.map((l) => l.method)).size === legs.length, "Duplicate payment method"),
    creditAmountPaisa: amountSchema.default(0),
    notes: z.string().trim().max(300).default(""),
  })
  .refine((sale) => sale.creditAmountPaisa === 0 || sale.customerId, {
    path: ["customerId"],
    message: "Choose a registered customer for credit",
  });

export const listSalesSchema = searchSchema;

export type CreateSaleInput = z.infer<typeof createSaleSchema>;
export type ListSalesInput = z.infer<typeof listSalesSchema>;

export const reverseSaleSchema = reversalSchema;

export const returnSaleSchema = z.object({
  reason: reasonSchema,
  // One entry per sale line, by position
  items: z
    .array(
      z.object({
        line: z.number().int().min(0).max(99),
        quantityMilli: z.number().int().positive().max(MAX_QUANTITY_MILLI),
      }),
    )
    .min(1, "Enter a quantity to return")
    .refine((items) => new Set(items.map((i) => i.line)).size === items.length, "Duplicate line"),
  refunds: z.object({
    creditNotePaisa: amountSchema.default(0),
    cashPaisa: amountSchema.default(0),
    qrPaisa: amountSchema.default(0),
    bankPaisa: amountSchema.default(0),
  }),
});

export type ReverseSaleInput = z.infer<typeof reverseSaleSchema>;
export type ReturnSaleInput = z.infer<typeof returnSaleSchema>;
