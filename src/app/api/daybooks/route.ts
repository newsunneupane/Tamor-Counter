import { requireAuth } from "@/server/auth/guard";
import { queries } from "@/server/cache/queries";
import { apiHandler, ok, parseQuery } from "@/server/http/apiHandler";
import { listDaybooksSchema } from "@/shared/schemas/daybook";

export const GET = apiHandler(async (request) => {
  await requireAuth(["ADMIN"]);
  const { daybooks, meta } = await queries.daybooks(parseQuery(request, listDaybooksSchema));
  return ok(daybooks, { meta });
});
