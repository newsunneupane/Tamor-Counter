import { requireAuth } from "@/server/auth/guard";
import { apiHandler, ok } from "@/server/http/apiHandler";

export const GET = apiHandler(async () => ok(await requireAuth()));
