import { requireAuth } from "@/server/auth/guard";
import { invalidate, queries } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, idempotencyFrom, ok, parseBody, parseQuery } from "@/server/http/apiHandler";
import { cashMovementService } from "@/server/services/cashMovementService";
import { createCashMovementSchema, listCashMovementsSchema } from "@/shared/schemas/daybook";

export const GET = apiHandler(async (request) => {
  await requireAuth(["ADMIN"]);
  const { movements, meta } = await queries.cashMovements(
    parseQuery(request, listCashMovementsSchema),
  );
  return ok(movements, { meta });
});

export const POST = apiHandler(async (request) => {
  const actor = await requireActor(request, ["ADMIN"]);
  const idempotency = idempotencyFrom(request);
  const input = await parseBody(request, createCashMovementSchema);
  const movement = await cashMovementService.record(input, actor, idempotency);
  invalidate("cashMovements");
  return ok(movement, { status: 201 });
});
