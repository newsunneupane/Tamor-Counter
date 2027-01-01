import type { ClientSession, QueryFilter, UpdateQuery } from "mongoose";
import type { ListCustomersInput } from "@/shared/schemas/customer";
import { connectDb } from "../db/connection";
import { Customer, type CustomerRecord } from "../db/models/customer";
import { containsText, skipFor } from "./query";

export const customerRepository = {
  async list({ search, dues, activeOnly, ...page }: ListCustomersInput & { activeOnly: boolean }) {
    await connectDb();
    const pattern = containsText(search);
    const filter = {
      ...(activeOnly && { status: "ACTIVE" as const }),
      ...(dues && { outstandingBalancePaisa: { $gt: 0 } }),
      ...(search && { $or: [{ name: pattern }, { phone: pattern }, { customerCode: pattern }] }),
    };
    const [items, total] = await Promise.all([
      Customer.find(filter)
        .sort(dues ? { outstandingBalancePaisa: -1, _id: 1 } : { name: 1, _id: 1 })
        .skip(skipFor(page))
        .limit(page.limit)
        .lean<CustomerRecord[]>(),
      Customer.countDocuments(filter),
    ]);
    return { items, total };
  },

  async findById(id: string, session?: ClientSession) {
    return Customer.findById(id).session(session ?? null).lean<CustomerRecord>();
  },

  async create(data: Record<string, unknown>, session: ClientSession) {
    const [customer] = await Customer.create([data], { session });
    return customer.toObject() as CustomerRecord;
  },

  /** Returns null when the customer does not match the guard. */
  async update(
    guard: QueryFilter<CustomerRecord>,
    update: UpdateQuery<CustomerRecord>,
    session: ClientSession,
  ) {
    return Customer.findOneAndUpdate(guard as object, update, {
      session,
      returnDocument: "after",
      runValidators: true,
    }).lean<CustomerRecord>();
  },
};
