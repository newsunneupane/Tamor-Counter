import { reversalSchema } from "@/shared/schemas/common";
import { invalidate, type Tag } from "../cache/queries";
import type { Actor } from "../repositories/auditRepository";
import type { IdempotentRequest } from "../services/idempotency";
import { requireActor } from "./actor";
import { apiHandler, idempotencyFrom, ok, parseBody, parseId } from "./apiHandler";

type Reverse = (
  id: string,
  reason: string,
  actor: Actor,
  request: Omit<IdempotentRequest, "payload">,
) => Promise<unknown>;

/** Every reversal is admin only, needs a reason and an idempotency key. */
export const reversalRoute = (entity: string, reverse: Reverse, tags: Tag[]) =>
  apiHandler<{ params: Promise<{ id: string }> }>(async (request, { params }) => {
    const actor = await requireActor(request, ["ADMIN"]);
    const id = await parseId(params, entity);
    const idempotency = idempotencyFrom(request);
    const { reason } = await parseBody(request, reversalSchema);
    const result = await reverse(id, reason, actor, idempotency);
    invalidate(...tags);
    return ok(result);
  });
