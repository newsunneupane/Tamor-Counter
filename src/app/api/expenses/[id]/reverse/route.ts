import { reversalRoute } from "@/server/http/reversalRoute";
import { expenseService } from "@/server/services/expenseService";

export const POST = reversalRoute("Expense", expenseService.reverse, ["expenses"]);
