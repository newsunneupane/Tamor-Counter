import { invalidate } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, ok, parseBody, parseId } from "@/server/http/apiHandler";
import { customerService } from "@/server/services/customerService";
import { updateCustomerSchema } from "@/shared/schemas/customer";

export const PATCH = apiHandler<{ params: Promise<{ id: string }> }>(async (request, { params }) => {
  const actor = await requireActor(request, ["ADMIN"]);
  const id = await parseId(params, "Customer");
  const input = await parseBody(request, updateCustomerSchema);
  const customer = await customerService.update(id, input, actor);
  invalidate("customers");
  return ok(customer);
});
