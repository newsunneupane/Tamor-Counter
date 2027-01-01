import { requireAuth } from "@/server/auth/guard";
import { apiHandler, ok, parseId } from "@/server/http/apiHandler";
import { saleService } from "@/server/services/saleService";

export const GET = apiHandler<{ params: Promise<{ id: string }> }>(async (_request, { params }) => {
  const { id: userId, role } = await requireAuth();
  return ok(await saleService.get(await parseId(params, "Sale"), userId, role));
});
