import { requireAuth } from "@/server/auth/guard";
import { invalidate, queries } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, idempotencyFrom, ok, parseBody, parseQuery } from "@/server/http/apiHandler";
import { customerService } from "@/server/services/customerService";
import { createCustomerSchema, listCustomersSchema } from "@/shared/schemas/customer";

export const GET = apiHandler(async (request) => {
  const { role } = await requireAuth();
  const { customers, meta } = await queries.customers(
    parseQuery(request, listCustomersSchema),
    role,
  );
  return ok(customers, { meta });
});

export const POST = apiHandler(async (request) => {
  const actor = await requireActor(request, ["ADMIN"]);
  const idempotency = idempotencyFrom(request);
  const input = await parseBody(request, createCustomerSchema);
  const customer = await customerService.create(input, actor, idempotency);
  invalidate("customers");
  return ok(customer, { status: 201 });
});
