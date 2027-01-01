import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { Daybook } from "@/server/db/models/daybook";
import { Product } from "@/server/db/models/product";
import { User } from "@/server/db/models/user";
import { verifyLedger } from "@/server/integrity/verifyLedger";
import type { Actor } from "@/server/repositories/auditRepository";
import { cashMovementService } from "@/server/services/cashMovementService";
import { customerService } from "@/server/services/customerService";
import { daybookService } from "@/server/services/daybookService";
import { expenseCategoryService } from "@/server/services/expenseCategoryService";
import { expenseService } from "@/server/services/expenseService";
import { inventoryService } from "@/server/services/inventoryService";
import { productService } from "@/server/services/productService";
import { saleCorrectionService } from "@/server/services/saleCorrectionService";
import { saleService } from "@/server/services/saleService";
import { createCustomerSchema, repaymentSchema } from "@/shared/schemas/customer";
import {
  closeDaybookSchema,
  createCashMovementSchema,
  listCashMovementsSchema,
  openDaybookSchema,
} from "@/shared/schemas/daybook";
import { createExpenseSchema } from "@/shared/schemas/expense";
import { createMovementSchema, listMovementsSchema } from "@/shared/schemas/inventory";
import { createProductSchema } from "@/shared/schemas/product";
import { createSaleSchema, returnSaleSchema } from "@/shared/schemas/sale";
import { useTestDatabase } from "./db";

useTestDatabase();

let admin: Actor;
let customerId: string;
let productId: string;
let saleId: string;
let expenseId: string;

const request = () => ({ key: randomUUID() as string, route: "test" });
const active = () => daybookService.getActive("ADMIN");
const dayOne = async () => (await Daybook.findOne({ businessDate: "2026-01-01" }).lean())!;
const due = async () => (await customerService.list({ search: "", page: 1, limit: 5, dues: false }, "ADMIN")).customers[0].outstandingBalancePaisa;
const stock = async () => (await Product.findById(productId))!.currentStockMilli;

const returnKilos = (quantityMilli: number, refunds: Record<string, number>) =>
  saleCorrectionService.returnItems(
    saleId,
    returnSaleSchema.parse({ items: [{ line: 0, quantityMilli }], refunds, reason: "Not wanted" }),
    admin,
    request(),
  );

beforeAll(async () => {
  const user = await User.create({ fullName: "Boss", username: "boss", passwordHash: "x", role: "ADMIN" });
  admin = { id: user._id.toString(), role: "ADMIN", ipAddress: "test" };
  await daybookService.open(
    openDaybookSchema.parse({
      businessDate: "2026-01-01",
      openingBalances: { cashPaisa: 100_000, qrPaisa: 0, bankPaisa: 0 },
    }),
    admin,
  );
  customerId = (
    await customerService.create(
      createCustomerSchema.parse({ name: "Hari", phone: "9800000000" }),
      admin,
      request(),
    )
  ).id;
  productId = (
    await productService.create(
      createProductSchema.parse({ name: "Rice", unit: "kg", initialStockMilli: 10_000 }),
      admin,
      request(),
    )
  ).id;
  // 5 kg at 110: 200 in cash and 350 on credit
  saleId = (
    await saleService.create(
      createSaleSchema.parse({
        customerId,
        items: [{ productId, quantityMilli: 5000, actualSellingPricePaisa: 11_000 }],
        payments: [{ method: "CASH", amountPaisa: 20_000 }],
        creditAmountPaisa: 35_000,
      }),
      admin,
      request(),
    )
  ).id;
});

describe("returns on a credit sale", () => {
  it("takes the refund off the due before any money is handed back", async () => {
    await expect(returnKilos(1000, { cashPaisa: 11_000 })).rejects.toThrow(/off the customer's due/);
    await returnKilos(1000, { creditNotePaisa: 11_000 });
    expect(await due()).toBe(24_000);
    expect(await stock()).toBe(6000);
    expect((await active()).balances).toMatchObject({ cashPaisa: 120_000 });
  });

  it("can be undone, putting the due and the stock back where they were", async () => {
    const { returns } = await saleCorrectionService.returnsFor(saleId);
    const sale = await saleCorrectionService.undoReturn(returns[0].id, "Entered by mistake", admin, request());
    expect(sale).toMatchObject({ status: "COMPLETED", returnedAmountPaisa: 0, creditReturnedPaisa: 0 });
    expect(await due()).toBe(35_000);
    expect(await stock()).toBe(5000);
    await expect(
      saleCorrectionService.undoReturn(returns[0].id, "Again", admin, request()),
    ).rejects.toThrow(/already been reversed/);
  });
});

describe("reversing entries from a closed day", () => {
  beforeAll(async () => {
    const category = await expenseCategoryService.create({ name: "Tea" }, admin);
    expenseId = (
      await expenseService.create(
        createExpenseSchema.parse({ categoryId: category.id, description: "Tea", amountPaisa: 5_000, paymentMethod: "CASH" }),
        admin,
        request(),
      )
    ).id;
    await cashMovementService.record(
      createCashMovementSchema.parse({ movementType: "CASH_DEPOSIT_TO_BANK", amountPaisa: 30_000, notes: "Deposit" }),
      admin,
      request(),
    );
    await customerService.repay(
      customerId,
      repaymentSchema.parse({ amountPaisa: 10_000, method: "CASH" }),
      admin,
      request(),
    );
    const { daybook, balances } = await active();
    await daybookService.setClosing(daybook!.id, true, admin);
    await daybookService.close(
      daybook!.id,
      closeDaybookSchema.parse({ actualCashCountedPaisa: balances!.cashPaisa }),
      admin,
      request(),
    );
    await daybookService.open(openDaybookSchema.parse({ businessDate: "2026-01-02", confirmHolidayOverride: true }), admin);
  });

  it("posts to today and leaves the closed day as it was", async () => {
    const before = (await dayOne()).closingSummary!.expected;
    const opening = (await active()).balances!;

    await expenseService.reverse(expenseId, "Not paid", admin, request());
    const { movements } = await cashMovementService.list(
      listCashMovementsSchema.parse({ daybookId: (await dayOne())._id.toString() }),
    );
    await cashMovementService.reverse(movements[0].id, "Never went", admin, request());
    const ledger = await customerService.ledger(customerId, { page: 1, limit: 20 });
    const repayment = ledger.entries.find((entry) => entry.entryType === "REPAYMENT")!;
    await customerService.reverseRepayment(repayment.id, "Bounced", admin, request());

    expect((await dayOne()).closingSummary!.expected).toEqual(before);
    // +50 expense back, +300 out of the bank, -100 repayment returned
    expect((await active()).balances).toMatchObject({
      cashPaisa: opening.cashPaisa + 5_000 + 30_000 - 10_000,
      bankPaisa: opening.bankPaisa - 30_000,
      receivablesPaisa: opening.receivablesPaisa + 10_000,
    });
    expect(await due()).toBe(35_000);
    await expect(expenseService.reverse(expenseId, "Again", admin, request())).rejects.toThrow(/already/);
  });

  it("reverses a hand-typed stock entry once, and never a sale's movement", async () => {
    await inventoryService.record(
      createMovementSchema.parse({ productId, movementType: "STOCK_RECEIVED", quantityMilli: 2000, reason: "Delivery" }),
      admin,
      request(),
    );
    const { movements } = await inventoryService.list(listMovementsSchema.parse({}));
    const received = movements.find((m) => m.movementType === "STOCK_RECEIVED")!;
    const sold = movements.find((m) => m.movementType === "STOCK_SOLD")!;
    expect(received.canReverse).toBe(true);
    expect(sold.canReverse).toBe(false);

    await inventoryService.reverse(received.id, "Wrong product", admin, request());
    expect(await stock()).toBe(5000);
    await expect(inventoryService.reverse(received.id, "Again", admin, request())).rejects.toThrow(/already/);
    await expect(inventoryService.reverse(sold.id, "No", admin, request())).rejects.toThrow(/sale/);
  });

  it("still balances afterwards", async () => {
    expect((await verifyLedger()).flatMap((result) => result.problems)).toEqual([]);
  });
});
