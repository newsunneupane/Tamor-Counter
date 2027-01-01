import { Types, type ClientSession } from "mongoose";
import { connectDb } from "../db/connection";
import { SaleReturn, type SaleReturnRecord } from "../db/models/saleReturn";

export const saleReturnRepository = {
  async create(data: Record<string, unknown>, session: ClientSession) {
    const [saleReturn] = await SaleReturn.create([data], { session });
    return saleReturn._id.toString();
  },

  async forSale(saleId: string) {
    await connectDb();
    return SaleReturn.find({ saleId }).sort({ createdAt: -1 }).lean<SaleReturnRecord[]>();
  },

  async total(daybookId: string, session?: ClientSession) {
    await connectDb();
    const [row] = await SaleReturn.aggregate<{ total: number }>([
      { $match: { daybookId: new Types.ObjectId(daybookId) } },
      { $group: { _id: null, total: { $sum: "$refundAmountPaisa" } } },
    ]).session(session ?? null);
    return row?.total ?? 0;
  },
};
