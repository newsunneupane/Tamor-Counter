import type { ClientSession, UpdateQuery } from "mongoose";
import { connectDb } from "../db/connection";
import { ExpenseCategory, type CategoryRecord } from "../db/models/expenseCategory";

export const expenseCategoryRepository = {
  async list() {
    await connectDb();
    return ExpenseCategory.find().sort({ name: 1 }).lean<CategoryRecord[]>();
  },

  async findById(id: string, session: ClientSession) {
    return ExpenseCategory.findById(id).session(session).lean<CategoryRecord>();
  },

  async create(data: Record<string, unknown>, session: ClientSession) {
    const [category] = await ExpenseCategory.create([data], { session });
    return category.toObject() as CategoryRecord;
  },

  async update(id: string, update: UpdateQuery<CategoryRecord>, session: ClientSession) {
    return ExpenseCategory.findByIdAndUpdate(id, update, {
      session,
      returnDocument: "after",
      runValidators: true,
    }).lean<CategoryRecord>();
  },
};
