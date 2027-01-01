import { invalidate } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, idempotencyFrom, ok, parseBody, parseId } from "@/server/http/apiHandler";
import { customerService } from "@/server/services/customerService";
import { repaymentSchema } from "@/shared/schemas/customer";

export const POST = apiHandler<{ params: Promise<{ id: string }> }>(async (request, { params }) => {
  const actor = await requireActor(request, ["ADMIN", "CASHIER"]);
  const id = await parseId(params, "Customer");
  const idempotency = idempotencyFrom(request);
  const input = await parseBody(request, repaymentSchema);
  const customer = await customerService.repay(id, input, actor, idempotency);
  invalidate("customers");
  return ok(customer, { status: 201 });
});
