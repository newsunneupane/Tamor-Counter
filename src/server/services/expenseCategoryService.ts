import type { CreateCategoryInput, UpdateCategoryInput } from "@/shared/schemas/expense";
import type { ExpenseCategoryDto } from "@/shared/types";
import type { CategoryRecord } from "../db/models/expenseCategory";
import { withTransaction } from "../db/transaction";
import { notFound } from "../http/errors";
import { auditRepository, type Actor } from "../repositories/auditRepository";
import { expenseCategoryRepository } from "../repositories/expenseCategoryRepository";

const ENTITY = "ExpenseCategory";

const toDto = ({ _id, name, isActive }: CategoryRecord): ExpenseCategoryDto => ({
  id: _id.toString(),
  name,
  isActive,
});

export const expenseCategoryService = {
  async list() {
    return (await expenseCategoryRepository.list()).map(toDto);
  },

  async create(input: CreateCategoryInput, actor: Actor) {
    return withTransaction(async (session) => {
      const category = toDto(
        await expenseCategoryRepository.create({ ...input, createdBy: actor.id }, session),
      );
      await auditRepository.record(
        actor,
        { action: "CATEGORY_CREATED", entityType: ENTITY, entityId: category.id, newValues: category },
        session,
      );
      return category;
    });
  },

  async update(id: string, input: UpdateCategoryInput, actor: Actor) {
    return withTransaction(async (session) => {
      const before = await expenseCategoryRepository.findById(id, session);
      if (!before) throw notFound("Category");
      const category = toDto((await expenseCategoryRepository.update(id, input, session))!);
      await auditRepository.record(
        actor,
        {
          action: "CATEGORY_UPDATED",
          entityType: ENTITY,
          entityId: id,
          previousValues: toDto(before),
          newValues: category,
        },
        session,
      );
      return category;
    });
  },
};
