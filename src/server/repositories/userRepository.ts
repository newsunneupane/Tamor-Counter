import type { ClientSession, UpdateQuery } from "mongoose";
import type { ListUsersInput } from "@/shared/schemas/user";
import { connectDb } from "../db/connection";
import { User, type UserRecord } from "../db/models/user";
import { containsText, skipFor } from "./query";

export const userRepository = {
  async findById(id: string, session?: ClientSession) {
    await connectDb();
    return User.findById(id).session(session ?? null).lean<UserRecord>();
  },

  async findForLogin(username: string) {
    await connectDb();
    return User.findOne({ username }).select("+passwordHash").lean<UserRecord>();
  },

  async list({ search, ...page }: ListUsersInput) {
    await connectDb();
    const pattern = containsText(search);
    const filter = search ? { $or: [{ fullName: pattern }, { username: pattern }] } : {};
    const [items, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skipFor(page))
        .limit(page.limit)
        .lean<UserRecord[]>(),
      User.countDocuments(filter),
    ]);
    return { items, total };
  },

  async create(data: Record<string, unknown>, session: ClientSession) {
    const [user] = await User.create([data], { session });
    return user.toObject() as UserRecord;
  },

  async update(id: string, update: UpdateQuery<UserRecord>, session: ClientSession) {
    return User.findByIdAndUpdate(id, update, {
      session,
      returnDocument: "after",
      runValidators: true,
    }).lean<UserRecord>();
  },

  async touchLastLogin(id: string) {
    await User.updateOne({ _id: id }, { lastLoginAt: new Date() });
  },
};
