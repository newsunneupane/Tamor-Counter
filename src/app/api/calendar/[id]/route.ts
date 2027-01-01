import { invalidate } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, ok, parseId } from "@/server/http/apiHandler";
import { calendarService } from "@/server/services/calendarService";

export const DELETE = apiHandler<{ params: Promise<{ id: string }> }>(
  async (request, { params }) => {
    const actor = await requireActor(request, ["ADMIN"]);
    const result = await calendarService.removeDay(await parseId(params, "Calendar day"), actor);
    invalidate("calendar");
    return ok(result);
  },
);
