import { requireAuth } from "@/server/auth/guard";
import { invalidate, queries } from "@/server/cache/queries";
import { requireActor } from "@/server/http/actor";
import { apiHandler, idempotencyFrom, ok, parseBody, parseQuery } from "@/server/http/apiHandler";
import { expenseService } from "@/server/services/expenseService";
import { createExpenseSchema, listExpensesSchema } from "@/shared/schemas/expense";

export const GET = apiHandler(async (request) => {
  const { id, role } = await requireAuth();
  const { expenses, meta } = await queries.expenses(
    parseQuery(request, listExpensesSchema),
    id,
    role,
  );
  return ok(expenses, { meta });
});

export const POST = apiHandler(async (request) => {
  const actor = await requireActor(request, ["ADMIN", "CASHIER"]);
  const idempotency = idempotencyFrom(request);
  const input = await parseBody(request, createExpenseSchema);
  const expense = await expenseService.create(input, actor, idempotency);
  invalidate("expenses");
  return ok(expense, { status: 201 });
});
