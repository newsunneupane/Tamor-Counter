import { requireAuth } from "@/server/auth/guard";
import { apiHandler, ok, parseId } from "@/server/http/apiHandler";
import { saleCorrectionService } from "@/server/services/saleCorrectionService";

export const GET = apiHandler<{ params: Promise<{ id: string }> }>(async (_request, { params }) => {
  await requireAuth(["ADMIN"]);
  return ok(await saleCorrectionService.returnsFor(await parseId(params, "Sale")));
});
