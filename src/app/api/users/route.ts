import { requireAuth } from "@/server/auth/guard";
import { invalidate, queries } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, ok, parseBody, parseQuery } from "@/server/http/apiHandler";
import { userService } from "@/server/services/userService";
import { createUserSchema, listUsersSchema } from "@/shared/schemas/user";

export const GET = apiHandler(async (request) => {
  await requireAuth(["ADMIN"]);
  const { users, meta } = await queries.users(parseQuery(request, listUsersSchema));
  return ok(users, { meta });
});

export const POST = apiHandler(async (request) => {
  const actor = await requireActor(request, ["ADMIN"]);
  const input = await parseBody(request, createUserSchema);
  const user = await userService.create(input, actor);
  invalidate("users");
  return ok(user, { status: 201 });
});
