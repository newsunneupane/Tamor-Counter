import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { User } from "@/server/db/models/user";
import type { Actor } from "@/server/repositories/auditRepository";
import { calendarService } from "@/server/services/calendarService";
import { daybookService } from "@/server/services/daybookService";
import { expenseCategoryService } from "@/server/services/expenseCategoryService";
import { expenseService } from "@/server/services/expenseService";
import { openDaybookSchema } from "@/shared/schemas/daybook";
import { createExpenseSchema } from "@/shared/schemas/expense";
import { useTestDatabase } from "./db";

useTestDatabase();

let admin: Actor;
let cashier: Actor;
let categoryId: string;

async function actorFor(username: string, role: Actor["role"], permissions = {}): Promise<Actor> {
  const user = await User.create({
    fullName: username,
    username,
    passwordHash: "x",
    role,
    permissions,
  });
  return { id: user._id.toString(), role, ipAddress: "test" };
}

const spend = (actor: Actor, amountPaisa: number, paymentMethod = "CASH") =>
  expenseService.create(
    createExpenseSchema.parse({ categoryId, description: "Tea", amountPaisa, paymentMethod }),
    actor,
    { key: randomUUID() as string, route: "test" },
  );

const active = () => daybookService.getActive("ADMIN");

beforeAll(async () => {
  admin = await actorFor("boss", "ADMIN");
  cashier = await actorFor("sita", "CASHIER", { maxExpenseLimitPaisa: 50_000 });
  categoryId = (await expenseCategoryService.create({ name: "Snacks" }, admin)).id;
  await daybookService.open(
    openDaybookSchema.parse({
      businessDate: "2026-01-01",
      openingBalances: { cashPaisa: 100_000, qrPaisa: 0, bankPaisa: 500_000 },
    }),
    admin,
  );
});

describe("expenses", () => {
  it("takes money from the account it was paid from", async () => {
    await spend(admin, 20_000, "BANK");
    await spend(cashier, 10_000);
    expect(await active()).toMatchObject({
      balances: { cashPaisa: 90_000, bankPaisa: 480_000 },
      activity: { expensesPaisa: 30_000 },
    });
  });

  it("enforces a cashier's limit and payment method", async () => {
    await expect(spend(cashier, 50_001)).rejects.toMatchObject({ status: 403 });
    await expect(spend(cashier, 100, "BANK")).rejects.toMatchObject({ status: 403 });
  });

  it("can switch cashier expenses off without touching weekly holidays", async () => {
    await calendarService.updateSettings({ allowCashierExpenses: false }, admin);
    await expect(spend(cashier, 100)).rejects.toMatchObject({ status: 403 });
    expect((await calendarService.month("2026-01")).weeklyHolidays).toEqual([6]);
    await calendarService.updateSettings({ allowCashierExpenses: true }, admin);
  });

  it("refuses to spend more than the account holds", async () => {
    await expect(spend(admin, 1_000_000)).rejects.toMatchObject({ code: "INSUFFICIENT_BALANCE" });
  });

  it("restores the balance on reversal, once", async () => {
    const before = (await active()).balances;
    const expense = await spend(admin, 5000);
    const reverse = () =>
      expenseService.reverse(expense.id, "entered twice", admin, {
        key: randomUUID() as string,
        route: "test",
      });
    expect(await reverse()).toMatchObject({ reversal: "REVERSAL", amountPaisa: -5_000 });
    expect((await active()).balances).toEqual(before);
    await expect(reverse()).rejects.toMatchObject({ code: "ALREADY_REVERSED" });
  });

  it("shows a cashier only their own expenses", async () => {
    const list = await expenseService.list(
      { search: "", page: 1, limit: 20 },
      cashier.id,
      "CASHIER",
    );
    expect(list.expenses.map((e) => e.recordedByName)).toEqual(["sita"]);
  });

  it("treats category names as case-insensitive", async () => {
    await expect(expenseCategoryService.create({ name: "SNACKS" }, admin)).rejects.toMatchObject({
      code: 11000,
    });
  });
});
