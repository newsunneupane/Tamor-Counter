import { requireAuth } from "@/server/auth/guard";
import { invalidate, queries } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, ok, parseBody } from "@/server/http/apiHandler";
import { expenseCategoryService } from "@/server/services/expenseCategoryService";
import { createCategorySchema } from "@/shared/schemas/expense";

export const GET = apiHandler(async () => {
  await requireAuth();
  return ok(await queries.categories());
});

export const POST = apiHandler(async (request) => {
  const actor = await requireActor(request, ["ADMIN"]);
  const input = await parseBody(request, createCategorySchema);
  const category = await expenseCategoryService.create(input, actor);
  invalidate("categories");
  return ok(category, { status: 201 });
});
