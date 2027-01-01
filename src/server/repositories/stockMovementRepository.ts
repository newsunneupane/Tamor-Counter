import type { ClientSession, Types } from "mongoose";
import type { ListMovementsInput } from "@/shared/schemas/inventory";
import { connectDb } from "../db/connection";
import { StockMovement } from "../db/models/stockMovement";
import { skipFor } from "./query";

export interface MovementRow {
  _id: Types.ObjectId;
  productId: { name: string; unit: string } | null;
  performedBy: { fullName: string } | null;
  movementType: string;
  quantityChangeMilli: number;
  previousStockMilli: number;
  newStockMilli: number;
  reason: string;
  createdAt: Date;
  referenceType: string;
  reversalOfId?: Types.ObjectId;
  reversedById?: Types.ObjectId;
}

export const stockMovementRepository = {
  async create(data: Record<string, unknown>, session: ClientSession) {
    const [movement] = await StockMovement.create([data], { session });
    return movement._id.toString();
  },

  async list({ productId, ...page }: ListMovementsInput) {
    await connectDb();
    const filter = productId ? { productId } : {};
    const [items, total] = await Promise.all([
      StockMovement.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skipFor(page))
        .limit(page.limit)
        .populate("productId", "name unit")
        .populate("performedBy", "fullName")
        .lean<MovementRow[]>(),
      StockMovement.countDocuments(filter),
    ]);
    return { items, total };
  },
};
