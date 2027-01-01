import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { CustomerLedger } from "@/server/db/models/customerLedger";
import { Payment } from "@/server/db/models/payment";
import { Product } from "@/server/db/models/product";
import { Sale } from "@/server/db/models/sale";
import { User } from "@/server/db/models/user";
import type { Actor } from "@/server/repositories/auditRepository";
import { customerService } from "@/server/services/customerService";
import { daybookService } from "@/server/services/daybookService";
import { productService } from "@/server/services/productService";
import { saleService } from "@/server/services/saleService";
import { lineSubtotal } from "@/shared/sale";
import { createCustomerSchema, repaymentSchema } from "@/shared/schemas/customer";
import { openDaybookSchema } from "@/shared/schemas/daybook";
import { createProductSchema } from "@/shared/schemas/product";
import { createSaleSchema, listSalesSchema } from "@/shared/schemas/sale";
import { useTestDatabase } from "./db";

useTestDatabase();

let actor: Actor;
const request = (key: string = randomUUID()) => ({ key, route: "test" });

const product = (name: string, initialStockMilli: number) =>
  productService.create(
    createProductSchema.parse({ name, unit: "pcs", initialStockMilli }),
    actor,
    request(),
  );

const customer = (phone: string) =>
  customerService.create(
    createCustomerSchema.parse({ name: "Ramesh Traders", phone }),
    actor,
    request(),
  );

const sell = (
  productId: string,
  quantity: number,
  extra: Record<string, unknown>,
  key?: string,
) =>
  saleService.create(
    createSaleSchema.parse({
      items: [{ productId, quantityMilli: quantity * 1000, actualSellingPricePaisa: 4000 }],
      payments: [],
      ...extra,
    }),
    actor,
    request(key),
  );

const cash = (amountPaisa: number) => ({ method: "CASH", amountPaisa });
const balances = async () => (await daybookService.getActive("ADMIN")).balances;

beforeAll(async () => {
  const user = await User.create({
    fullName: "Sita",
    username: "sita",
    passwordHash: "x",
    role: "ADMIN",
  });
  actor = { id: user._id.toString(), role: "ADMIN", ipAddress: "test" };
  await daybookService.open(
    openDaybookSchema.parse({
      businessDate: "2026-01-01",
      openingBalances: { cashPaisa: 1_000_000, qrPaisa: 0, bankPaisa: 0 },
    }),
    actor,
  );
});

describe("sales", () => {
  it("rounds fractional quantities to the nearest paisa", () => {
    expect(lineSubtotal(1500, 333)).toBe(500);
    expect(lineSubtotal(333, 100)).toBe(33);
  });

  it("splits a sale across cash, QR and credit", async () => {
    const water = await product("Water", 100_000);
    const buyer = await customer("9841000000");
    const sale = await sell(water.id, 50, {
      customerId: buyer.id,
      payments: [cash(50_000), { method: "QR", amountPaisa: 100_000 }],
      creditAmountPaisa: 50_000,
    });

    expect(sale).toMatchObject({ saleNumber: "INV-20260101-0001", totalAmountPaisa: 200_000 });
    expect(await balances()).toMatchObject({
      cashPaisa: 1_050_000,
      qrPaisa: 100_000,
      receivablesPaisa: 50_000,
    });
    expect((await Product.findById(water.id))!.currentStockMilli).toBe(50_000);

    const repaid = await customerService.repay(
      buyer.id,
      repaymentSchema.parse({ amountPaisa: 20_000, method: "BANK" }),
      actor,
      request(),
    );
    expect(repaid.outstandingBalancePaisa).toBe(30_000);
    expect(await balances()).toMatchObject({ bankPaisa: 20_000, receivablesPaisa: 30_000 });
    expect(await Sale.countDocuments()).toBe(1);
    expect(await CustomerLedger.countDocuments({ customerId: buyer.id })).toBe(2);

    await expect(
      customerService.repay(
        buyer.id,
        repaymentSchema.parse({ amountPaisa: 30_001, method: "CASH" }),
        actor,
        request(),
      ),
    ).rejects.toMatchObject({ code: "OVERPAYMENT" });
  });

  it("rejects payments that do not add up, and credit without a customer", async () => {
    const pen = await product("Pen", 10_000);
    await expect(sell(pen.id, 1, { payments: [cash(3999)] })).rejects.toMatchObject({
      status: 400,
    });
    expect(() => sell(pen.id, 1, { creditAmountPaisa: 4000 })).toThrow("registered customer");
  });

  it("sells the last unit only once, leaving nothing behind for the loser", async () => {
    const last = await product("Last one", 1000);
    const before = await Payment.countDocuments();
    const results = await Promise.allSettled(
      [1, 2].map(() => sell(last.id, 1, { payments: [cash(4000)] })),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.find((r) => r.status === "rejected")).toMatchObject({
      reason: { code: "INSUFFICIENT_STOCK" },
    });
    expect(await Payment.countDocuments()).toBe(before + 1);
  });

  it("records a repeated submit once", async () => {
    const soap = await product("Soap", 10_000);
    const key = randomUUID();
    const [first, second] = await Promise.all(
      [1, 2].map(() => sell(soap.id, 1, { payments: [cash(4000)] }, key)),
    );
    expect(second.saleNumber).toBe(first.saleNumber);
    expect((await Product.findById(soap.id))!.currentStockMilli).toBe(9000);
  });

  it("limits a cashier to their own sales", async () => {
    const query = listSalesSchema.parse({});
    const other = await saleService.list(query, "65a100000000000000000009", "CASHIER");
    expect(other.sales).toHaveLength(0);
    const own = await saleService.list(query, actor.id, "CASHIER");
    expect(own.sales.length).toBeGreaterThan(0);
  });
});
