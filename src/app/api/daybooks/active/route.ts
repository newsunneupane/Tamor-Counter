import { requireAuth } from "@/server/auth/guard";
import { apiHandler, ok } from "@/server/http/apiHandler";
import { daybookService } from "@/server/services/daybookService";

export const GET = apiHandler(async () => {
  const { role } = await requireAuth();
  return ok(await daybookService.getActive(role));
});
