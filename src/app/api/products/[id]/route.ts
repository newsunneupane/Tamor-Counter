import { invalidate } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, ok, parseBody, parseId } from "@/server/http/apiHandler";
import { productService } from "@/server/services/productService";
import { updateProductSchema } from "@/shared/schemas/product";

export const PATCH = apiHandler<{ params: Promise<{ id: string }> }>(async (request, { params }) => {
  const actor = await requireActor(request, ["ADMIN"]);
  const id = await parseId(params, "Product");
  const input = await parseBody(request, updateProductSchema);
  const product = await productService.update(id, input, actor);
  invalidate("products", "movements");
  return ok(product);
});
