import { connectDb } from "../db/connection";
import { LoginAttempt } from "../db/models/loginAttempt";

export const loginAttemptRepository = {
  /** Atomically counts an attempt, restarting the count once the window has expired. */
  async hit(key: string, windowMs: number): Promise<number> {
    await connectDb();
    const now = new Date();
    const expired = { $lte: [{ $ifNull: ["$expiresAt", now] }, now] };
    const attempt = await LoginAttempt.findOneAndUpdate(
      { key },
      [
        {
          $set: {
            count: { $cond: [expired, 1, { $add: ["$count", 1] }] },
            expiresAt: { $cond: [expired, new Date(now.getTime() + windowMs), "$expiresAt"] },
          },
        },
      ],
      { upsert: true, returnDocument: "after", updatePipeline: true },
    ).lean();
    return attempt!.count;
  },

  async clear(key: string) {
    await LoginAttempt.deleteOne({ key });
  },
};
