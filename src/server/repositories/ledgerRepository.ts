import { Types, type ClientSession } from "mongoose";
import type { PageInput } from "@/shared/schemas/common";
import { connectDb } from "../db/connection";
import { CustomerLedger, type LedgerRecord } from "../db/models/customerLedger";
import { skipFor } from "./query";

export const ledgerRepository = {
  async create(data: Record<string, unknown>, session: ClientSession) {
    await CustomerLedger.create([data], { session });
  },

  async list(customerId: string, page: PageInput) {
    await connectDb();
    const [items, total] = await Promise.all([
      CustomerLedger.find({ customerId })
        .sort({ createdAt: -1, _id: -1 })
        .skip(skipFor(page))
        .limit(page.limit)
        .lean<LedgerRecord[]>(),
      CustomerLedger.countDocuments({ customerId }),
    ]);
    return { items, total };
  },

  /** Net change in customer dues posted to one daybook. */
  async receivablesChange(daybookId: string, session?: ClientSession) {
    await connectDb();
    const [row] = await CustomerLedger.aggregate<{ change: number }>([
      { $match: { daybookId: new Types.ObjectId(daybookId) } },
      { $group: { _id: null, change: { $sum: { $subtract: ["$debitPaisa", "$creditPaisa"] } } } },
    ]).session(session ?? null);
    return row?.change ?? 0;
  },
};
