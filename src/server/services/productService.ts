import type { Role } from "@/shared/constants";
import type {
  CreateProductInput,
  ListProductsInput,
  UpdateProductInput,
} from "@/shared/schemas/product";
import { isValidForUnit, wholeUnitMessage } from "@/shared/quantity";
import { withTransaction } from "../db/transaction";
import { AppError, notFound } from "../http/errors";
import { auditRepository, type Actor } from "../repositories/auditRepository";
import { productRepository } from "../repositories/productRepository";
import { toSetUnset } from "../repositories/query";
import { runIdempotent, type IdempotentRequest } from "./idempotency";
import { toProductDto } from "./productMapper";
import { applyStockChange } from "./stockService";

const ENTITY = "Product";

export const productService = {
  async list(query: ListProductsInput, role: Role) {
    const { items, total } = await productRepository.list({
      ...query,
      activeOnly: role !== "ADMIN",
    });
    return { products: items.map(toProductDto), meta: { page: query.page, limit: query.limit, total } };
  },

  async create(input: CreateProductInput, actor: Actor, request: Omit<IdempotentRequest, "payload">) {
    const { initialStockMilli, ...fields } = input;
    const data = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== null));

    return runIdempotent({ ...request, payload: input }, actor, async (session) => {
      let record = await productRepository.create({ ...data, createdBy: actor.id }, session);
      if (initialStockMilli > 0) {
        ({ product: record } = await applyStockChange(
          {
            product: record,
            movementType: "INITIAL_STOCK",
            changeMilli: initialStockMilli,
            reason: "Opening stock",
            referenceType: "MANUAL",
            referenceId: record._id.toString(),
          },
          actor,
          session,
        ));
      }
      const product = toProductDto(record);
      await auditRepository.record(
        actor,
        { action: "PRODUCT_CREATED", entityType: ENTITY, entityId: product.id, newValues: product },
        session,
      );
      return product;
    });
  },

  async update(id: string, input: UpdateProductInput, actor: Actor) {
    return withTransaction(async (session) => {
      const before = await productRepository.findById(id, session);
      if (!before) throw notFound(ENTITY);
      const { minStockAlertMilli } = input;
      if (minStockAlertMilli !== undefined && !isValidForUnit(minStockAlertMilli, before.unit)) {
        throw new AppError(400, "VALIDATION_ERROR", wholeUnitMessage(before.unit));
      }
      const after = await productRepository.update(id, toSetUnset(input), session);
      if (!after) throw notFound(ENTITY);

      const product = toProductDto(after);
      await auditRepository.record(
        actor,
        {
          action: "PRODUCT_UPDATED",
          entityType: ENTITY,
          entityId: id,
          previousValues: toProductDto(before),
          newValues: product,
        },
        session,
      );
      return product;
    });
  },
};
