import { invalidate } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, ok, parseBody } from "@/server/http/apiHandler";
import { daybookService } from "@/server/services/daybookService";
import { openDaybookSchema } from "@/shared/schemas/daybook";

export const POST = apiHandler(async (request) => {
  const actor = await requireActor(request, ["ADMIN"]);
  const input = await parseBody(request, openDaybookSchema);
  const daybook = await daybookService.open(input, actor);
  invalidate("daybooks");
  return ok(daybook, { status: 201 });
});
