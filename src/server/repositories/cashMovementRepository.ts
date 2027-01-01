import { Types, type ClientSession } from "mongoose";
import type { CashMovementType } from "@/shared/daybook";
import type { ListCashMovementsInput } from "@/shared/schemas/daybook";
import { connectDb } from "../db/connection";
import { CashMovement } from "../db/models/cashMovement";
import { skipFor } from "./query";

export interface CashMovementRow {
  _id: Types.ObjectId;
  movementType: string;
  amountPaisa: number;
  referenceNumber?: string | null;
  notes: string;
  recordedBy: { fullName: string } | null;
  createdAt: Date;
  reversalOfId?: Types.ObjectId;
  reversedById?: Types.ObjectId;
}

export const cashMovementRepository = {
  async create(data: Record<string, unknown>, session: ClientSession) {
    const [movement] = await CashMovement.create([data], { session });
    return movement._id.toString();
  },

  async totals(daybookId: string, session?: ClientSession) {
    await connectDb();
    const rows = await CashMovement.aggregate<{ _id: CashMovementType; amountPaisa: number }>([
      { $match: { daybookId: new Types.ObjectId(daybookId) } },
      { $group: { _id: "$movementType", amountPaisa: { $sum: "$amountPaisa" } } },
    ]).session(session ?? null);
    return rows.map(({ _id, amountPaisa }) => ({ type: _id, amountPaisa }));
  },

  async list({ daybookId, ...page }: ListCashMovementsInput) {
    await connectDb();
    const [items, total] = await Promise.all([
      CashMovement.find({ daybookId })
        .sort({ createdAt: -1, _id: -1 })
        .skip(skipFor(page))
        .limit(page.limit)
        .populate("recordedBy", "fullName")
        .lean<CashMovementRow[]>(),
      CashMovement.countDocuments({ daybookId }),
    ]);
    return { items, total };
  },
};
