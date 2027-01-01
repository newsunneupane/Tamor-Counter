import { invalidate } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, idempotencyFrom, ok, parseBody, parseId } from "@/server/http/apiHandler";
import { saleCorrectionService } from "@/server/services/saleCorrectionService";
import { returnSaleSchema } from "@/shared/schemas/sale";

export const POST = apiHandler<{ params: Promise<{ id: string }> }>(async (request, { params }) => {
  const actor = await requireActor(request, ["ADMIN"]);
  const id = await parseId(params, "Sale");
  const idempotency = idempotencyFrom(request);
  const input = await parseBody(request, returnSaleSchema);
  const sale = await saleCorrectionService.returnItems(id, input, actor, idempotency);
  invalidate("sales", "products", "movements", "customers");
  return ok(sale);
});
