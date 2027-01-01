import { z } from "zod";
import { isValidForUnit, MAX_QUANTITY_MILLI, UNITS, wholeUnitMessage } from "../quantity";
import { searchSchema } from "./common";

const quantitySchema = z.number().int().min(0).max(MAX_QUANTITY_MILLI);

const productFields = {
  name: z.string().trim().min(1, "Name is required").max(150),
  sku: z.string().trim().toUpperCase().min(1).max(40).nullable(),
  category: z.string().trim().min(1).max(60),
  description: z.string().trim().max(500).nullable(),
  minStockAlertMilli: quantitySchema,
  defaultSellingPricePaisa: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).nullable(),
};

export const createProductSchema = z
  .object({
    ...productFields,
    sku: productFields.sku.default(null),
    category: productFields.category.default("General"),
    description: productFields.description.default(null),
    minStockAlertMilli: productFields.minStockAlertMilli.default(5000),
    defaultSellingPricePaisa: productFields.defaultSellingPricePaisa.default(null),
    unit: z.enum(UNITS),
    initialStockMilli: quantitySchema.default(0),
  })
  .superRefine((product, context) => {
    for (const field of ["initialStockMilli", "minStockAlertMilli"] as const) {
      if (!isValidForUnit(product[field], product.unit)) {
        context.addIssue({ code: "custom", path: [field], message: wholeUnitMessage(product.unit) });
      }
    }
  });

// No stock or unit here: stock moves only through movements, and a new unit would reinterpret it
export const updateProductSchema = z
  .object({ ...productFields, isActive: z.boolean() })
  .partial();

export const listProductsSchema = searchSchema.extend({
  lowStock: z.stringbool().default(false),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ListProductsInput = z.infer<typeof listProductsSchema>;
