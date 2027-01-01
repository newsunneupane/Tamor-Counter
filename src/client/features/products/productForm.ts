import { paisaToRupees, rupeesToPaisa } from "@/shared/money";
import { formatQuantity, quantityToMilli, type Unit } from "@/shared/quantity";
import { createMovementSchema } from "@/shared/schemas/inventory";
import { createProductSchema, updateProductSchema } from "@/shared/schemas/product";
import type { ProductDto } from "@/shared/types";

const textReader = (form: FormData) => (name: string) => String(form.get(name) ?? "").trim();

function parseQuantity(value: string, label: string) {
  const milli = quantityToMilli(value || "0");
  if (milli === null) throw new Error(`${label} must be a number with up to 3 decimals`);
  return milli;
}

function parsePrice(value: string) {
  if (!value) return null;
  const paisa = rupeesToPaisa(value);
  if (paisa === null) throw new Error("Price must be an amount such as 30 or 30.50");
  return paisa;
}

export const formatPrice = (paisa: number | null | undefined) =>
  paisa == null ? "" : paisaToRupees(paisa);

export const formatStock = (milli: number, unit: Unit) => `${formatQuantity(milli)} ${unit}`;

export function readProductForm(form: FormData, product: ProductDto | null) {
  const text = textReader(form);
  const values = {
    name: text("name"),
    sku: text("sku") || null,
    category: text("category") || "General",
    description: text("description") || null,
    unit: text("unit"),
    minStockAlertMilli: parseQuantity(text("minStock"), "Low-stock level"),
    initialStockMilli: parseQuantity(text("initialStock"), "Opening stock"),
    defaultSellingPricePaisa: parsePrice(text("price")),
  };
  const result = (product ? updateProductSchema : createProductSchema).safeParse(values);
  if (!result.success) throw new Error(result.error.issues[0].message);
  return result.data;
}

export function readMovementForm(form: FormData, productId: string) {
  const text = textReader(form);
  const result = createMovementSchema.safeParse({
    productId,
    movementType: text("movementType"),
    quantityMilli: parseQuantity(text("quantity"), "Quantity"),
    reason: text("reason"),
  });
  if (!result.success) throw new Error(result.error.issues[0].message);
  return result.data;
}
