import { invalidate } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, ok, parseBody, parseId } from "@/server/http/apiHandler";
import { userService } from "@/server/services/userService";
import { updateUserSchema } from "@/shared/schemas/user";

export const PATCH = apiHandler<{ params: Promise<{ id: string }> }>(async (request, { params }) => {
  const actor = await requireActor(request, ["ADMIN"]);
  const id = await parseId(params, "User");
  const input = await parseBody(request, updateUserSchema);
  const user = await userService.update(id, input, actor);
  // Stock history shows who made each change
  invalidate("users", "movements");
  return ok(user);
});
