import { setSessionCookie } from "@/server/auth/cookie";
import { apiHandler, clientIp, ok, parseBody } from "@/server/http/apiHandler";
import { authService } from "@/server/services/authService";
import { loginSchema } from "@/shared/schemas/auth";

export const POST = apiHandler(async (request) => {
  const input = await parseBody(request, loginSchema);
  const { token, user } = await authService.login(input, clientIp(request));
  await setSessionCookie(token);
  return ok(user);
});
