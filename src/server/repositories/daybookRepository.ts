import type { ClientSession, UpdateQuery } from "mongoose";
import type { DaybookStatus } from "@/shared/daybook";
import type { PageInput } from "@/shared/schemas/common";
import { connectDb } from "../db/connection";
import { Daybook, type DaybookRecord } from "../db/models/daybook";
import { skipFor } from "./query";

const ACTIVE = { status: { $in: ["OPEN", "CLOSING"] as DaybookStatus[] } };

export const daybookRepository = {
  async findActive(session?: ClientSession) {
    await connectDb();
    return Daybook.findOne(ACTIVE)
      .session(session ?? null)
      .lean<DaybookRecord>();
  },

  async findById(id: string, session: ClientSession) {
    return Daybook.findById(id).session(session).lean<DaybookRecord>();
  },

  async findLatest(session?: ClientSession) {
    await connectDb();
    return Daybook.findOne()
      .sort({ businessDate: -1 })
      .session(session ?? null)
      .lean<DaybookRecord>();
  },

  async list(page: PageInput) {
    await connectDb();
    const [items, total] = await Promise.all([
      Daybook.find()
        .sort({ businessDate: -1 })
        .skip(skipFor(page))
        .limit(page.limit)
        .lean<DaybookRecord[]>(),
      Daybook.countDocuments(),
    ]);
    return { items, total };
  },

  async create(data: Record<string, unknown>, session: ClientSession) {
    const [daybook] = await Daybook.create([data], { session });
    return daybook.toObject() as DaybookRecord;
  },

  /** Updates only if the daybook is still in the expected state. */
  async transition(
    filter: { _id?: string; status: DaybookStatus },
    update: UpdateQuery<DaybookRecord>,
    session: ClientSession,
  ) {
    return Daybook.findOneAndUpdate(filter, update, {
      session,
      returnDocument: "after",
    }).lean<DaybookRecord>();
  },
};
