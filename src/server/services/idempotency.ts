import { createHash } from "node:crypto";
import type { ClientSession } from "mongoose";
import { withTransaction } from "../db/transaction";
import { AppError } from "../http/errors";
import type { Actor } from "../repositories/auditRepository";
import { idempotencyRepository } from "../repositories/idempotencyRepository";

export interface IdempotentRequest {
  key: string;
  route: string;
  payload: unknown;
}

type StoredKey = NonNullable<Awaited<ReturnType<typeof idempotencyRepository.find>>>;

/** Runs `work` once per key. A repeat of the same request gets the saved result back. */
export async function runIdempotent<T>(
  { key, route, payload }: IdempotentRequest,
  actor: Actor,
  work: (session: ClientSession) => Promise<T>,
): Promise<T> {
  const requestHash = createHash("sha256").update(JSON.stringify(payload)).digest("hex");

  const replay = (stored: StoredKey) => {
    const isSameRequest =
      stored.userId.toString() === actor.id &&
      stored.route === route &&
      stored.requestHash === requestHash;
    if (!isSameRequest) {
      throw new AppError(409, "DUPLICATE_REQUEST", "This form was already submitted. Reload and check.");
    }
    return stored.responseBody as T;
  };

  try {
    return await withTransaction(async (session) => {
      const stored = await idempotencyRepository.find(key, session);
      if (stored) return replay(stored);

      const result = await work(session);
      await idempotencyRepository.save(
        { key, route, requestHash, userId: actor.id, responseBody: result },
        session,
      );
      return result;
    });
  } catch (error) {
    // A concurrent request with the same key may have committed first
    const stored = (error as { code?: number }).code === 11000 && (await idempotencyRepository.find(key));
    if (stored) return replay(stored);
    throw error;
  }
}
