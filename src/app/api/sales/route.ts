import { requireAuth } from "@/server/auth/guard";
import { invalidate, queries } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, idempotencyFrom, ok, parseBody, parseQuery } from "@/server/http/apiHandler";
import { saleService } from "@/server/services/saleService";
import { createSaleSchema, listSalesSchema } from "@/shared/schemas/sale";

export const GET = apiHandler(async (request) => {
  const { id, role } = await requireAuth();
  const { sales, meta } = await queries.sales(parseQuery(request, listSalesSchema), id, role);
  return ok(sales, { meta });
});

export const POST = apiHandler(async (request) => {
  const actor = await requireActor(request, ["ADMIN", "CASHIER"]);
  const idempotency = idempotencyFrom(request);
  const input = await parseBody(request, createSaleSchema);
  const sale = await saleService.create(input, actor, idempotency);
  invalidate("sales", "products", "movements", "customers");
  return ok(sale, { status: 201 });
});
