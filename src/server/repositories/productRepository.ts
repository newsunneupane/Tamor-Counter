import type { ClientSession, UpdateQuery } from "mongoose";
import type { ListProductsInput } from "@/shared/schemas/product";
import { connectDb } from "../db/connection";
import { Product, type ProductRecord } from "../db/models/product";
import { containsText, skipFor } from "./query";

export const productRepository = {
  async list({ search, lowStock, activeOnly, ...page }: ListProductsInput & { activeOnly: boolean }) {
    await connectDb();
    const pattern = containsText(search);
    const filter = {
      ...((activeOnly || lowStock) && { isActive: true }),
      ...(search && { $or: [{ name: pattern }, { sku: pattern }] }),
      ...(lowStock && { $expr: { $lte: ["$currentStockMilli", "$minStockAlertMilli"] } }),
    };
    const [items, total] = await Promise.all([
      Product.find(filter)
        .sort({ name: 1, _id: 1 })
        .skip(skipFor(page))
        .limit(page.limit)
        .lean<ProductRecord[]>(),
      Product.countDocuments(filter),
    ]);
    return { items, total };
  },

  async findById(id: string, session: ClientSession) {
    return Product.findById(id).session(session).lean<ProductRecord>();
  },

  async create(data: Record<string, unknown>, session: ClientSession) {
    const [product] = await Product.create([data], { session });
    return product.toObject() as ProductRecord;
  },

  async update(id: string, update: UpdateQuery<ProductRecord>, session: ClientSession) {
    return Product.findByIdAndUpdate(id, update, {
      session,
      returnDocument: "after",
      runValidators: true,
    }).lean<ProductRecord>();
  },

  /** Applies a stock change atomically. Returns null if it would take stock below zero. */
  async changeStock(id: string, changeMilli: number, session: ClientSession) {
    const guard = changeMilli < 0 ? { currentStockMilli: { $gte: -changeMilli } } : {};
    return Product.findOneAndUpdate(
      { _id: id, ...guard },
      { $inc: { currentStockMilli: changeMilli } },
      { session, returnDocument: "after" },
    ).lean<ProductRecord>();
  },
};
