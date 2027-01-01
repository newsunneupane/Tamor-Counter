import { invalidate } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, ok, parseBody, parseId } from "@/server/http/apiHandler";
import { expenseCategoryService } from "@/server/services/expenseCategoryService";
import { updateCategorySchema } from "@/shared/schemas/expense";

export const PATCH = apiHandler<{ params: Promise<{ id: string }> }>(async (request, { params }) => {
  const actor = await requireActor(request, ["ADMIN"]);
  const id = await parseId(params, "Category");
  const input = await parseBody(request, updateCategorySchema);
  const category = await expenseCategoryService.update(id, input, actor);
  invalidate("categories");
  return ok(category);
});
