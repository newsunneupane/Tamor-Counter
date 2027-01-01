import { invalidate } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, idempotencyFrom, ok, parseBody, parseId } from "@/server/http/apiHandler";
import { daybookService } from "@/server/services/daybookService";
import { closeDaybookSchema } from "@/shared/schemas/daybook";

export const POST = apiHandler<{ params: Promise<{ id: string }> }>(async (request, { params }) => {
  const actor = await requireActor(request, ["ADMIN"]);
  const id = await parseId(params, "Daybook");
  const idempotency = idempotencyFrom(request);
  const input = await parseBody(request, closeDaybookSchema);
  const daybook = await daybookService.close(id, input, actor, idempotency);
  invalidate("daybooks");
  return ok(daybook);
});
