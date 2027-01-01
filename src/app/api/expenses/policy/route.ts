import { requireAuth } from "@/server/auth/guard";
import { apiHandler, ok } from "@/server/http/apiHandler";
import { expenseService } from "@/server/services/expenseService";

// Never cached: it decides what this user may do
export const GET = apiHandler(async () => {
  const { id } = await requireAuth();
  return ok(await expenseService.policy(id));
});
