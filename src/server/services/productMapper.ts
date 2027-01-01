import type { MovementType } from "@/shared/inventory";
import type { Unit } from "@/shared/quantity";
import type { ProductDto, StockMovementDto } from "@/shared/types";
import type { ProductRecord } from "../db/models/product";
import type { MovementRow } from "../repositories/stockMovementRepository";
import { reversalState } from "./reversal";

export function toProductDto(product: ProductRecord): ProductDto {
  return {
    id: product._id.toString(),
    name: product.name,
    sku: product.sku ?? null,
    category: product.category,
    description: product.description ?? null,
    unit: product.unit,
    currentStockMilli: product.currentStockMilli,
    minStockAlertMilli: product.minStockAlertMilli,
    defaultSellingPricePaisa: product.defaultSellingPricePaisa ?? null,
    isActive: product.isActive,
  };
}

export function toMovementDto(row: MovementRow): StockMovementDto {
  return {
    id: row._id.toString(),
    productName: row.productId?.name ?? "Unknown product",
    unit: (row.productId?.unit ?? "pcs") as Unit,
    movementType: row.movementType as MovementType,
    quantityChangeMilli: row.quantityChangeMilli,
    previousStockMilli: row.previousStockMilli,
    newStockMilli: row.newStockMilli,
    reason: row.reason,
    performedByName: row.performedBy?.fullName ?? "Unknown user",
    createdAt: row.createdAt.toISOString(),
    reversal: reversalState(row),
    canReverse: row.referenceType === "MANUAL" && !row.reversalOfId && !row.reversedById,
  };
}
