import "server-only";
import { API, listKey } from "@/shared/api";
import { listMovementsSchema } from "@/shared/schemas/inventory";
import { listProductsSchema } from "@/shared/schemas/product";
import { listUsersSchema } from "@/shared/schemas/user";
import { queries } from "./queries";

// Each helper returns the first page in the shape the matching client hook expects.
// As with `queries`, the calling page must authorize first.

export async function prefetchUsers() {
  const params = { search: "", page: 1 };
  const { users, meta } = await queries.users(listUsersSchema.parse(params));
  return { [listKey(API.users, params)]: { data: users, meta } };
}

export async function prefetchProducts(lowStock = false) {
  const params = { search: "", page: 1, lowStock };
  const query = listProductsSchema.parse({ ...params, lowStock: String(lowStock) });
  const { products, meta } = await queries.products(query, "ADMIN");
  return { [listKey(API.products, params)]: { data: products, meta } };
}

export async function prefetchMovements() {
  const params = { page: 1 };
  const { movements, meta } = await queries.movements(listMovementsSchema.parse(params));
  return { [listKey(API.movements, params)]: { data: movements, meta } };
}
