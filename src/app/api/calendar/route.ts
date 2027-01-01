import { requireAuth } from "@/server/auth/guard";
import { invalidate, queries } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, ok, parseBody, parseQuery } from "@/server/http/apiHandler";
import { calendarService } from "@/server/services/calendarService";
import { monthSchema, saveDaySchema } from "@/shared/schemas/calendar";

export const GET = apiHandler(async (request) => {
  await requireAuth();
  return ok(await queries.calendar(parseQuery(request, monthSchema).month));
});

export const POST = apiHandler(async (request) => {
  const actor = await requireActor(request, ["ADMIN"]);
  const input = await parseBody(request, saveDaySchema);
  const day = await calendarService.saveDay(input, actor);
  invalidate("calendar");
  return ok(day);
});
