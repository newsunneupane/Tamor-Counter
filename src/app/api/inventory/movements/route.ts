import { requireAuth } from "@/server/auth/guard";
import { invalidate, queries } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, idempotencyFrom, ok, parseBody, parseQuery } from "@/server/http/apiHandler";
import { inventoryService } from "@/server/services/inventoryService";
import { createMovementSchema, listMovementsSchema } from "@/shared/schemas/inventory";

export const GET = apiHandler(async (request) => {
  await requireAuth(["ADMIN"]);
  const { movements, meta } = await queries.movements(parseQuery(request, listMovementsSchema));
  return ok(movements, { meta });
});

export const POST = apiHandler(async (request) => {
  const actor = await requireActor(request, ["ADMIN"]);
  const idempotency = idempotencyFrom(request);
  const input = await parseBody(request, createMovementSchema);
  const product = await inventoryService.record(input, actor, idempotency);
  invalidate("products", "movements");
  return ok(product, { status: 201 });
});
