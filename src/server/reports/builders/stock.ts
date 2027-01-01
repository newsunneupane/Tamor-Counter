import { MOVEMENT_LABELS, type MovementType } from "@/shared/inventory";
import type { ProductRecord } from "../../db/models/product";
import { reportRepository } from "../../repositories/reportRepository";
import type { Period } from "../period";
import { col, section } from "../section";

const stockStatus = ({ currentStockMilli, minStockAlertMilli }: ProductRecord) =>
  currentStockMilli <= 0 ? "Out" : currentStockMilli <= minStockAlertMilli ? "Low" : "OK";

const PRODUCT_COLUMNS = [
  col.text("product", "Product"),
  col.text("sku", "SKU"),
  col.text("category", "Category"),
  col.text("unit", "Unit"),
  col.quantity("stock", "In stock"),
  col.quantity("minimum", "Alert at"),
];

const productRow = (product: ProductRecord) => ({
  product: product.name,
  sku: product.sku ?? "",
  category: product.category,
  unit: product.unit,
  stock: product.currentStockMilli,
  minimum: product.minStockAlertMilli,
});

export async function inventory() {
  const products = await reportRepository.products();
  return [
    section(
      [...PRODUCT_COLUMNS, col.text("status", "Status")],
      products.map((product) => ({ ...productRow(product), status: stockStatus(product) })),
    ),
  ];
}

export async function lowStock() {
  const products = await reportRepository.products();
  return [
    section(
      [...PRODUCT_COLUMNS, col.quantity("short", "Below alert by")],
      products
        .filter((product) => stockStatus(product) !== "OK")
        .map((product) => ({
          ...productRow(product),
          short: product.minStockAlertMilli - product.currentStockMilli,
        })),
    ),
  ];
}

export async function stockMovements(period: Period) {
  const movements = await reportRepository.stockMovements(period);
  return [
    section(
      [
        col.datetime("time", "Time"),
        col.text("product", "Product"),
        col.text("type", "Movement"),
        col.quantity("change", "Change"),
        col.quantity("before", "Before"),
        col.quantity("after", "After"),
        col.text("reason", "Reason"),
        col.text("by", "By"),
      ],
      movements.map((movement) => ({
        time: movement.createdAt.toISOString(),
        product: movement.product ?? "Unknown product",
        type: MOVEMENT_LABELS[movement.movementType as MovementType],
        change: movement.quantityChangeMilli,
        before: movement.previousStockMilli,
        after: movement.newStockMilli,
        reason: movement.reason,
        by: movement.user ?? "Unknown user",
      })),
    ),
  ];
}
