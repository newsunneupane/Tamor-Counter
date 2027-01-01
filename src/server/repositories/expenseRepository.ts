import { Types, type ClientSession } from "mongoose";
import type { ListExpensesInput } from "@/shared/schemas/expense";
import type { PaymentMethod } from "@/shared/sale";
import { connectDb } from "../db/connection";
import { Expense, type ExpenseRecord } from "../db/models/expense";
import { containsText, skipFor } from "./query";

/** Restricts a cashier to their own expenses in one daybook. */
export interface ExpenseScope {
  recordedBy: string;
  daybookId: string;
}

export const expenseRepository = {
  async create(data: Record<string, unknown>, session: ClientSession) {
    const [expense] = await Expense.create([data], { session });
    return expense.toObject() as unknown as ExpenseRecord;
  },

  async list({ search, ...page }: ListExpensesInput, scope: ExpenseScope | null) {
    await connectDb();
    const pattern = containsText(search);
    const filter = {
      ...scope,
      ...(search && {
        $or: [
          { expenseNumber: pattern },
          { description: pattern },
          { categoryNameSnapshot: pattern },
        ],
      }),
    };
    const [items, total] = await Promise.all([
      Expense.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skipFor(page))
        .limit(page.limit)
        .lean<ExpenseRecord[]>(),
      Expense.countDocuments(filter),
    ]);
    return { items, total };
  },

  async totals(daybookId: string, session?: ClientSession) {
    await connectDb();
    const rows = await Expense.aggregate<{ _id: PaymentMethod; amountPaisa: number }>([
      { $match: { daybookId: new Types.ObjectId(daybookId) } },
      { $group: { _id: "$paymentMethod", amountPaisa: { $sum: "$amountPaisa" } } },
    ]).session(session ?? null);
    return rows.map(({ _id, amountPaisa }) => ({ method: _id, amountPaisa }));
  },
};
