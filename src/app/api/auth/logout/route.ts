import { clearSessionCookie } from "@/server/auth/cookie";
import { apiHandler, ok } from "@/server/http/apiHandler";

export const POST = apiHandler(async () => {
  await clearSessionCookie();
  return ok(null);
});
