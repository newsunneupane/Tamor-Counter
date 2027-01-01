import { invalidate } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, ok, parseBody } from "@/server/http/apiHandler";
import { calendarService } from "@/server/services/calendarService";
import { updateSettingsSchema } from "@/shared/schemas/calendar";

export const PATCH = apiHandler(async (request) => {
  const actor = await requireActor(request, ["ADMIN"]);
  const input = await parseBody(request, updateSettingsSchema);
  const settings = await calendarService.updateSettings(input, actor);
  invalidate("calendar");
  return ok(settings);
});
