import type { ClientSession } from "mongoose";
import { Counter } from "../db/models/counter";

export const counterRepository = {
  async next(key: string, session: ClientSession) {
    const counter = await Counter.findOneAndUpdate(
      { _id: key },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: "after", session },
    ).lean();
    return String(counter!.seq).padStart(4, "0");
  },
};
