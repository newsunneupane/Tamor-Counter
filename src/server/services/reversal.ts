import { Types, type ClientSession, type Model } from "mongoose";
import type { ReversalState } from "@/shared/types";
import { AppError, notFound } from "../http/errors";

interface Reversible {
  reversalOfId?: unknown;
  reversedById?: unknown;
}

export const reversalState = ({ reversalOfId, reversedById }: Reversible): ReversalState =>
  reversalOfId ? "REVERSAL" : reversedById ? "REVERSED" : null;

/**
 * Marks an entry as reversed and hands back the id the reversing entry must use. The filter
 * makes it atomic, so one entry can never be reversed twice.
 */
export async function claimReversal<T>(
  // Each collection has its own document type; only the two reference fields matter here
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  model: Model<any>,
  id: string,
  entity: string,
  session: ClientSession,
) {
  const reversalId = new Types.ObjectId();
  const original = await model
    .findOneAndUpdate(
      { _id: id, reversalOfId: null, reversedById: null },
      { reversedById: reversalId },
      { session },
    )
    .lean<T>();
  if (original) return { original, reversalId };

  const existing = await model.findById(id).session(session).lean<Reversible>();
  if (!existing) throw notFound(entity);
  throw new AppError(
    409,
    "ALREADY_REVERSED",
    existing.reversalOfId ? "A reversal cannot be reversed" : "This has already been reversed",
  );
}
