import { requireAuth } from "@/server/auth/guard";
import { queries } from "@/server/cache/queries";
import { apiHandler, ok, parseId, parseQuery } from "@/server/http/apiHandler";
import { listLedgerSchema } from "@/shared/schemas/customer";

export const GET = apiHandler<{ params: Promise<{ id: string }> }>(async (request, { params }) => {
  await requireAuth();
  const id = await parseId(params, "Customer");
  const { entries, meta } = await queries.ledger(id, parseQuery(request, listLedgerSchema));
  return ok(entries, { meta });
});
