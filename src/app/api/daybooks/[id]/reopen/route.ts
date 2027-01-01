import { invalidate } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, ok, parseBody, parseId } from "@/server/http/apiHandler";
import { daybookService } from "@/server/services/daybookService";
import { reopenDaybookSchema } from "@/shared/schemas/daybook";

export const POST = apiHandler<{ params: Promise<{ id: string }> }>(async (request, { params }) => {
  const actor = await requireActor(request, ["ADMIN"]);
  const id = await parseId(params, "Daybook");
  const input = await parseBody(request, reopenDaybookSchema);
  const daybook = await daybookService.reopen(id, input, actor);
  invalidate("daybooks");
  return ok(daybook);
});
