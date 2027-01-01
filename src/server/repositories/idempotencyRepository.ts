import type { ClientSession } from "mongoose";
import { IdempotencyKey } from "../db/models/idempotencyKey";

export const idempotencyRepository = {
  async find(key: string, session?: ClientSession) {
    return IdempotencyKey.findOne({ key })
      .session(session ?? null)
      .lean();
  },

  async save(data: Record<string, unknown>, session: ClientSession) {
    await IdempotencyKey.create([data], { session });
  },
};
