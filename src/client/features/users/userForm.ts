import { paisaToRupees, rupeesToPaisa } from "@/shared/money";
import { createUserSchema, updateUserSchema } from "@/shared/schemas/user";
import type { UserDto } from "@/shared/types";

function parseLimit(value: string) {
  if (!value.trim()) return null;
  const paisa = rupeesToPaisa(value);
  if (paisa === null) throw new Error("Expense limit must be an amount such as 5000 or 5000.50");
  return paisa;
}

export const formatLimit = (paisa: number | null | undefined) =>
  paisa == null ? "" : paisaToRupees(paisa);

/** Reads the dialog's fields and validates them with the same schema the API uses. */
export function readUserForm(form: FormData, user: UserDto | null) {
  const text = (name: string) => String(form.get(name) ?? "");
  const values = {
    fullName: text("fullName"),
    email: text("email").trim() || null,
    role: text("role") || user?.role,
    permissions: {
      canRecordExpenses: form.has("canRecordExpenses"),
      canRecordBankExpenses: form.has("canRecordBankExpenses"),
      maxExpenseLimitPaisa: parseLimit(text("expenseLimit")),
    },
    password: text("password") || undefined,
    username: text("username"),
  };
  const result = (user ? updateUserSchema : createUserSchema).safeParse(values);
  if (!result.success) throw new Error(result.error.issues[0].message);
  return result.data;
}
