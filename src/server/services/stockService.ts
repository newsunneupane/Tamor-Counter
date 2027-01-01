import type { ClientSession, Types } from "mongoose";
import { toBusinessDate } from "@/shared/date";
import type { MovementType, REFERENCE_TYPES } from "@/shared/inventory";
import { formatQuantity } from "@/shared/quantity";
import type { ProductRecord } from "../db/models/product";
import { AppError, notFound } from "../http/errors";
import type { Actor } from "../repositories/auditRepository";
import { productRepository } from "../repositories/productRepository";
import { stockMovementRepository } from "../repositories/stockMovementRepository";

interface StockChange {
  product: ProductRecord;
  movementType: MovementType;
  changeMilli: number;
  reason: string;
  referenceType: (typeof REFERENCE_TYPES)[number];
  referenceId?: string;
  /** Defaults to today; sales use the open daybook's date */
  businessDate?: string;
  /** Set when this movement undoes an earlier one */
  reversalId?: Types.ObjectId;
  reversalOfId?: string;
}

/** The only path that changes stock, so every change leaves a movement record. */
export async function applyStockChange(
  { product, changeMilli, businessDate = toBusinessDate(), reversalId, ...movement }: StockChange,
  actor: Actor,
  session: ClientSession,
) {
  const productId = product._id.toString();
  const updated = await productRepository.changeStock(productId, changeMilli, session);
  if (!updated) {
    const current = await productRepository.findById(productId, session);
    if (!current) throw notFound("Product");
    throw new AppError(
      409,
      "INSUFFICIENT_STOCK",
      `Only ${formatQuantity(current.currentStockMilli)} ${current.unit} left for ${current.name}`,
    );
  }
  const movementId = await stockMovementRepository.create(
    {
      ...movement,
      ...(reversalId && { _id: reversalId }),
      productId,
      quantityChangeMilli: changeMilli,
      previousStockMilli: updated.currentStockMilli - changeMilli,
      newStockMilli: updated.currentStockMilli,
      businessDate,
      performedBy: actor.id,
    },
    session,
  );
  return { movementId, product: updated };
}
