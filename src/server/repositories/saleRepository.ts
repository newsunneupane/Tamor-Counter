import { Types, type ClientSession, type UpdateQuery } from "mongoose";
import type { ListSalesInput } from "@/shared/schemas/sale";
import { connectDb } from "../db/connection";
import { Sale, type SaleRecord } from "../db/models/sale";
import { containsText, skipFor } from "./query";

/** Restricts a cashier to their own sales in one daybook. */
export interface SaleScope {
  cashierId: string;
  daybookId: string;
}

export const saleRepository = {
  async create(data: Record<string, unknown>, session: ClientSession) {
    const [sale] = await Sale.create([data], { session });
    return sale.toObject() as unknown as SaleRecord;
  },

  async findById(id: string, session?: ClientSession) {
    await connectDb();
    return Sale.findById(id)
      .session(session ?? null)
      .lean<SaleRecord>();
  },

  async update(id: string, update: UpdateQuery<SaleRecord>, session: ClientSession) {
    const sale = await Sale.findByIdAndUpdate(id, update, {
      session,
      returnDocument: "after",
    }).lean<SaleRecord>();
    return sale!;
  },

  async list({ search, ...page }: ListSalesInput, scope: SaleScope | null) {
    await connectDb();
    const pattern = containsText(search);
    const filter = {
      ...scope,
      ...(search && { $or: [{ saleNumber: pattern }, { customerNameSnapshot: pattern }] }),
    };
    const [items, total] = await Promise.all([
      Sale.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skipFor(page))
        .limit(page.limit)
        .lean<SaleRecord[]>(),
      Sale.countDocuments(filter),
    ]);
    return { items, total };
  },

  async totals(daybookId: string, session?: ClientSession) {
    await connectDb();
    const [row] = await Sale.aggregate<{ count: number; total: number; credit: number }>([
      { $match: { daybookId: new Types.ObjectId(daybookId), status: { $ne: "REVERSED" } } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          total: { $sum: "$totalAmountPaisa" },
          credit: { $sum: "$creditAmountPaisa" },
        },
      },
    ]).session(session ?? null);
    return {
      salesCount: row?.count ?? 0,
      salesTotalPaisa: row?.total ?? 0,
      creditSalesPaisa: row?.credit ?? 0,
    };
  },
};
