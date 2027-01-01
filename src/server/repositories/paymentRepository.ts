import { Types, type ClientSession } from "mongoose";
import type { PaymentMethod } from "@/shared/sale";
import { connectDb } from "../db/connection";
import { Payment } from "../db/models/payment";

export interface PaymentTotal {
  sourceType: string;
  direction: "INFLOW" | "OUTFLOW";
  method: PaymentMethod;
  amountPaisa: number;
}

export const paymentRepository = {
  async createMany(data: Record<string, unknown>[], session: ClientSession) {
    if (data.length) await Payment.create(data, { session, ordered: true });
  },

  async reverseForSale(saleId: string, session: ClientSession) {
    await Payment.updateMany({ saleId, sourceType: "SALE" }, { status: "REVERSED" }, { session });
  },

  async totals(daybookId: string, session?: ClientSession): Promise<PaymentTotal[]> {
    await connectDb();
    const rows = await Payment.aggregate<{ _id: Omit<PaymentTotal, "amountPaisa">; amountPaisa: number }>([
      { $match: { daybookId: new Types.ObjectId(daybookId), status: "POSTED" } },
      {
        $group: {
          _id: { sourceType: "$sourceType", direction: "$direction", method: "$method" },
          amountPaisa: { $sum: "$amountPaisa" },
        },
      },
    ]).session(session ?? null);
    return rows.map(({ _id, amountPaisa }) => ({ ..._id, amountPaisa }));
  },
};
