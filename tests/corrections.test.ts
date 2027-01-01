import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { Customer } from "@/server/db/models/customer";
import { Product } from "@/server/db/models/product";
import { Sale } from "@/server/db/models/sale";
import { User } from "@/server/db/models/user";
import type { Actor } from "@/server/repositories/auditRepository";
import { cashMovementService } from "@/server/services/cashMovementService";
import { customerService } from "@/server/services/customerService";
import { daybookService } from "@/server/services/daybookService";
import { productService } from "@/server/services/productService";
import { saleCorrectionService } from "@/server/services/saleCorrectionService";
import { saleService } from "@/server/services/saleService";
import { createCustomerSchema, repaymentSchema } from "@/shared/schemas/customer";
import { createCashMovementSchema, openDaybookSchema } from "@/shared/schemas/daybook";
import { createProductSchema } from "@/shared/schemas/product";
import { createSaleSchema, returnSaleSchema } from "@/shared/schemas/sale";
import { useTestDatabase } from "./db";

useTestDatabase();

let actor: Actor;
let productId: string;
let customerId: string;
const request = () => ({ key: randomUUID() as string, route: "test" });
const active = () => daybookService.getActive("ADMIN");
const stock = async () => (await Product.findById(productId))!.currentStockMilli;
const due = async () => (await Customer.findById(customerId))!.outstandingBalancePaisa;

// 3 pieces at NPR 40 with NPR 10 off: total 11000 paisa
const sell = (cashPaisa: number, creditAmountPaisa = 0) =>
  saleService.create(
    createSaleSchema.parse({
      customerId,
      items: [{ productId, quantityMilli: 3000, actualSellingPricePaisa: 4000 }],
      discountPaisa: 1000,
      payments: cashPaisa ? [{ method: "CASH", amountPaisa: cashPaisa }] : [],
      creditAmountPaisa,
    }),
    actor,
    request(),
  );

const giveBack = (id: string, quantity: number, refunds: Record<string, number>) =>
  saleCorrectionService.returnItems(
    id,
    returnSaleSchema.parse({
      reason: "not wanted",
      items: [{ line: 0, quantityMilli: quantity * 1000 }],
      refunds,
    }),
    actor,
    request(),
  );

const reverse = (id: string) =>
  saleCorrectionService.reverse(id, { reason: "typed wrong" }, actor, request());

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
      openingBalances: { cashPaisa: 0, qrPaisa: 0, bankPaisa: 0 },
    }),
    actor,
  );
  const product = createProductSchema.parse({
    name: "Water",
    unit: "pcs",
    initialStockMilli: 100_000,
  });
  productId = (await productService.create(product, actor, request())).id;
  const customer = createCustomerSchema.parse({ name: "Ramesh", phone: "9841000000" });
  customerId = (await customerService.create(customer, actor, request())).id;
});

describe("reversal", () => {
  it("undoes stock, money, dues and today's totals, once only", async () => {
    const before = { ...(await active()), stock: await stock() };
    const sale = await sell(6000, 5000);

    expect(await reverse(sale.id)).toMatchObject({ status: "REVERSED" });
    const after = await active();
    expect(after.balances).toEqual(before.balances);
    expect(after.activity).toMatchObject({ salesCount: 0, salesTotalPaisa: 0 });
    expect(await stock()).toBe(before.stock);
    expect(await due()).toBe(0);
    expect(await Sale.countDocuments()).toBe(1);
    await expect(reverse(sale.id)).rejects.toMatchObject({ code: "SALE_STATE" });
  });

  it("is refused, leaving everything as it was, if the cash has since left the drawer", async () => {
    const sale = await sell(11_000);
    const drawing = createCashMovementSchema.parse({
      movementType: "OWNER_DRAWING",
      amountPaisa: 11_000,
      notes: "took cash",
    });
    await cashMovementService.record(drawing, actor, request());
    const stockBefore = await stock();

    await expect(reverse(sale.id)).rejects.toMatchObject({ code: "INSUFFICIENT_BALANCE" });
    expect((await Sale.findById(sale.id))!.status).toBe("COMPLETED");
    expect(await stock()).toBe(stockBefore);
  });

  it("is refused once part of the sale has been returned", async () => {
    const sale = await sell(11_000);
    await giveBack(sale.id, 1, { cashPaisa: 3667 });
    await expect(reverse(sale.id)).rejects.toMatchObject({ code: "SALE_STATE" });
  });
});

describe("returns", () => {
  it("shares the discount and refunds exactly the total across partial returns", async () => {
    const sale = await sell(11_000);
    const first = await giveBack(sale.id, 1, { cashPaisa: 3667 });
    expect(first).toMatchObject({ status: "PARTIALLY_RETURNED", returnedAmountPaisa: 3667 });
    await giveBack(sale.id, 1, { cashPaisa: 3666 });
    const last = await giveBack(sale.id, 1, { cashPaisa: 3667 });
    expect(last).toMatchObject({ status: "RETURNED", returnedAmountPaisa: 11_000 });
    await expect(giveBack(sale.id, 1, { cashPaisa: 0 })).rejects.toMatchObject({
      code: "SALE_STATE",
    });
  });

  it("can reduce the customer's due instead of paying out", async () => {
    const sale = await sell(0, 11_000);
    const stockBefore = await stock();
    await giveBack(sale.id, 3, { creditNotePaisa: 11_000 });
    expect(await due()).toBe(0);
    expect(await stock()).toBe(stockBefore + 3000);
    expect((await active()).balances?.receivablesPaisa).toBe(0);
  });

  it("refuses a due reduction already repaid, and a wrong refund total", async () => {
    const sale = await sell(0, 11_000);
    await customerService.repay(
      customerId,
      repaymentSchema.parse({ amountPaisa: 11_000, method: "BANK" }),
      actor,
      request(),
    );
    await expect(giveBack(sale.id, 3, { creditNotePaisa: 11_000 })).rejects.toMatchObject({
      code: "SALE_STATE",
    });
    await expect(giveBack(sale.id, 3, { bankPaisa: 5 })).rejects.toMatchObject({ status: 400 });
    await giveBack(sale.id, 3, { bankPaisa: 11_000 });
  });

  it("refuses a refund larger than the account holds", async () => {
    const sale = await sell(11_000);
    await expect(giveBack(sale.id, 3, { qrPaisa: 11_000 })).rejects.toMatchObject({
      code: "INSUFFICIENT_BALANCE",
    });
    expect((await Sale.findById(sale.id))!.status).toBe("COMPLETED");
  });
});
