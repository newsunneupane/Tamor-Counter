import { ExpensesView } from "@/client/features/expenses/ExpensesView";
import { requirePageUser } from "@/server/auth/guard";

export default async function ExpensesPage() {
  const { role } = await requirePageUser();
  return <ExpensesView isAdmin={role === "ADMIN"} />;
}
