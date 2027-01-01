import type { ManualMovementType } from "@/shared/inventory";
import { isValidForUnit, wholeUnitMessage } from "@/shared/quantity";
import type { CreateMovementInput, ListMovementsInput } from "@/shared/schemas/inventory";
import { StockMovement, type StockMovementRecord } from "../db/models/stockMovement";
import { AppError, notFound } from "../http/errors";
import { auditRepository, type Actor } from "../repositories/auditRepository";
import { productRepository } from "../repositories/productRepository";
import { stockMovementRepository } from "../repositories/stockMovementRepository";
import { runIdempotent, type IdempotentRequest } from "./idempotency";
import { toMovementDto, toProductDto } from "./productMapper";
import { claimReversal } from "./reversal";
import { applyStockChange } from "./stockService";

const STOCK_OUT: readonly ManualMovementType[] = ["DAMAGED_STOCK", "LOST_STOCK"];

export const inventoryService = {
  async list(query: ListMovementsInput) {
    const { items, total } = await stockMovementRepository.list(query);
    return { movements: items.map(toMovementDto), meta: { page: query.page, limit: query.limit, total } };
  },

  async record(input: CreateMovementInput, actor: Actor, request: Omit<IdempotentRequest, "payload">) {
    const { productId, movementType, quantityMilli, reason } = input;
    const changeMilli = STOCK_OUT.includes(movementType) ? -quantityMilli : quantityMilli;

    return runIdempotent({ ...request, payload: input }, actor, async (session) => {
      const product = await productRepository.findById(productId, session);
      if (!product) throw notFound("Product");
      if (!isValidForUnit(changeMilli, product.unit)) {
        throw new AppError(400, "VALIDATION_ERROR", wholeUnitMessage(product.unit));
      }

      const result = await applyStockChange(
        { product, movementType, changeMilli, reason, referenceType: "MANUAL" },
        actor,
        session,
      );
      await auditRepository.record(
        actor,
        {
          action: "STOCK_MOVEMENT_RECORDED",
          entityType: "StockMovement",
          entityId: result.movementId,
          previousValues: { currentStockMilli: product.currentStockMilli },
          newValues: { movementType, changeMilli, currentStockMilli: result.product.currentStockMilli },
          reason,
        },
        session,
      );
      return toProductDto(result.product);
    });
  },

  /** Puts back a hand-typed stock entry with an equal and opposite movement. */
  async reverse(id: string, reason: string, actor: Actor, request: Omit<IdempotentRequest, "payload">) {
    return runIdempotent({ ...request, payload: { reason } }, actor, async (session) => {
      const { original, reversalId } = await claimReversal<StockMovementRecord>(
        StockMovement,
        id,
        "Stock entry",
        session,
      );
      if (original.referenceType !== "MANUAL") {
        throw new AppError(409, "STOCK_STATE", "Undo this from its sale instead");
      }
      const product = await productRepository.findById(original.productId.toString(), session);
      if (!product) throw notFound("Product");

      const result = await applyStockChange(
        {
          product,
          movementType: "REVERSAL",
          changeMilli: -original.quantityChangeMilli,
          reason,
          referenceType: "REVERSAL",
          referenceId: id,
          reversalId,
          reversalOfId: id,
        },
        actor,
        session,
      );
      await auditRepository.record(
        actor,
        {
          action: "STOCK_MOVEMENT_REVERSED",
          entityType: "StockMovement",
          entityId: id,
          previousValues: { currentStockMilli: product.currentStockMilli },
          newValues: { currentStockMilli: result.product.currentStockMilli },
          reason,
        },
        session,
      );
      return toProductDto(result.product);
    });
  },
};
