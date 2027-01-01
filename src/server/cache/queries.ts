import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";
import { calendarService } from "../services/calendarService";
import { cashMovementService } from "../services/cashMovementService";
import { customerService } from "../services/customerService";
import { daybookService } from "../services/daybookService";
import { expenseCategoryService } from "../services/expenseCategoryService";
import { expenseService } from "../services/expenseService";
import { inventoryService } from "../services/inventoryService";
import { productService } from "../services/productService";
import { saleService } from "../services/saleService";
import { userService } from "../services/userService";

// Vercel shares this cache between serverless instances, unlike module-level memory.
// Every write through the API expires its tags; the TTL covers changes made outside the app.
const TTL_SECONDS = 60;

export type Tag = "users" | "products" | "movements" | "daybooks" | "cashMovements" | "calendar" | "sales" | "customers" | "expenses" | "categories";

function cached<Args extends unknown[], T>(tag: Tag, query: (...args: Args) => Promise<T>) {
  return unstable_cache(query, [tag, query.name], { tags: [tag], revalidate: TTL_SECONDS });
}

/** Callers must authorize first: nothing here reads the session. */
export const queries = {
  users: cached("users", userService.list),
  products: cached("products", productService.list),
  movements: cached("movements", inventoryService.list),
  daybooks: cached("daybooks", daybookService.list),
  cashMovements: cached("cashMovements", cashMovementService.list),
  calendar: cached("calendar", calendarService.month),
  sales: cached("sales", saleService.list),
  customers: cached("customers", customerService.list),
  expenses: cached("expenses", expenseService.list),
  categories: cached("categories", expenseCategoryService.list),
  ledger: cached("customers", customerService.ledger),
};

export function invalidate(...tags: Tag[]) {
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
}
// The active daybook is never cached: it is live financial state and changes at midnight.
