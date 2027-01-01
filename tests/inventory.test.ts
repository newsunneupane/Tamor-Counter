import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { AuditLog } from "@/server/db/models/auditLog";
import { Product } from "@/server/db/models/product";
import { StockMovement } from "@/server/db/models/stockMovement";
import type { Actor } from "@/server/repositories/auditRepository";
import { inventoryService } from "@/server/services/inventoryService";
import { productService } from "@/server/services/productService";
import { formatQuantity, quantityToMilli } from "@/shared/quantity";
import { createMovementSchema } from "@/shared/schemas/inventory";
import {
  createProductSchema,
  listProductsSchema,
  updateProductSchema,
} from "@/shared/schemas/product";
import { useTestDatabase } from "./db";

useTestDatabase();

const actor: Actor = { id: "65a100000000000000000000", role: "ADMIN", ipAddress: "test" };
const request = (key: string = randomUUID()) => ({ key, route: "test" });

const createProduct = (overrides: Record<string, unknown> = {}, key: string = randomUUID()) =>
  productService.create(
    createProductSchema.parse({ name: "Rice", unit: "kg", initialStockMilli: 2500, ...overrides }),
    actor,
    request(key),
  );

const movement = (productId: string, movementType: string, quantityMilli: number) =>
  createMovementSchema.parse({ productId, movementType, quantityMilli, reason: "test reason" });

const stockOf = async (id: string) => (await Product.findById(id))!.currentStockMilli;

describe("quantities", () => {
  it("round-trips decimals exactly", () => {
    expect(quantityToMilli("1.5")).toBe(1500);
    expect(quantityToMilli("-0.125")).toBe(-125);
    expect(quantityToMilli("1.2345")).toBeNull();
    expect(formatQuantity(-1500)).toBe("-1.5");
    expect(formatQuantity(20000)).toBe("20");
    expect(formatQuantity(0)).toBe("0");
  });

  it("rejects fractions of a piece", () => {
    expect(() => createProductSchema.parse({ name: "Pen", unit: "pcs", initialStockMilli: 500 }))
      .toThrow("whole numbers");
  });
});

describe("products and stock", () => {
  it("records opening stock as a movement", async () => {
    const product = await createProduct();
    expect(product.currentStockMilli).toBe(2500);
    const movements = await StockMovement.find({ productId: product.id });
    expect(movements).toMatchObject([{ movementType: "INITIAL_STOCK", newStockMilli: 2500 }]);
  });

  it("creates once when the same submit is repeated", async () => {
    const key = randomUUID();
    const [first, second] = await Promise.all([
      createProduct({ name: "Oil" }, key),
      createProduct({ name: "Oil" }, key),
    ]);
    expect(second.id).toBe(first.id);
    expect(await Product.countDocuments({ name: "Oil" })).toBe(1);
    await expect(createProduct({ name: "Ghee" }, key)).rejects.toMatchObject({ status: 409 });
  });

  it("never lets concurrent write-offs take stock below zero", async () => {
    const { id } = await createProduct({ name: "Sugar", initialStockMilli: 1000 });
    const results = await Promise.allSettled(
      [1, 2].map(() =>
        inventoryService.record(movement(id, "DAMAGED_STOCK", 1000), actor, request()),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.find((r) => r.status === "rejected")).toMatchObject({
      reason: { code: "INSUFFICIENT_STOCK" },
    });
    expect(await stockOf(id)).toBe(0);
    expect(await StockMovement.countDocuments({ productId: id })).toBe(2);
  });

  it("does not change stock through a product update", async () => {
    const { id } = await createProduct({ name: "Salt", sku: "salt-1" });
    const input = updateProductSchema.parse({ name: "Sea salt", sku: null, currentStockMilli: 9 });
    const updated = await productService.update(id, input, actor);
    expect(updated).toMatchObject({ name: "Sea salt", sku: null, currentStockMilli: 2500 });
    expect(await AuditLog.countDocuments({ action: "PRODUCT_UPDATED" })).toBe(1);
  });

  it("filters low stock and hides inactive products from cashiers", async () => {
    const { id } = await createProduct({ name: "Tea", initialStockMilli: 100000 });
    await productService.update(id, { isActive: false }, actor);

    const search = (role: Actor["role"], extra = {}) =>
      productService.list(listProductsSchema.parse({ search: "tea", ...extra }), role);
    expect((await search("ADMIN")).products).toHaveLength(1);
    expect((await search("CASHIER")).products).toHaveLength(0);

    const low = await productService.list(listProductsSchema.parse({ lowStock: "true" }), "ADMIN");
    expect(low.products.map((p) => p.name)).toContain("Sugar");
    expect(low.products.map((p) => p.name)).not.toContain("Tea");
  });
});
