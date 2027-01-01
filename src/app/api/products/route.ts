import { requireAuth } from "@/server/auth/guard";
import { invalidate, queries } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, idempotencyFrom, ok, parseBody, parseQuery } from "@/server/http/apiHandler";
import { productService } from "@/server/services/productService";
import { createProductSchema, listProductsSchema } from "@/shared/schemas/product";

export const GET = apiHandler(async (request) => {
  const { role } = await requireAuth();
  const { products, meta } = await queries.products(parseQuery(request, listProductsSchema), role);
  return ok(products, { meta });
});

export const POST = apiHandler(async (request) => {
  const actor = await requireActor(request, ["ADMIN"]);
  const idempotency = idempotencyFrom(request);
  const input = await parseBody(request, createProductSchema);
  const product = await productService.create(input, actor, idempotency);
  invalidate("products", "movements");
  return ok(product, { status: 201 });
});
