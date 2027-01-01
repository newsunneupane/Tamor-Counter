import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { User } from "@/server/db/models/user";
import { toExcel } from "@/server/reports/export/excel";
import { toPdf } from "@/server/reports/export/pdf";
import { reportService } from "@/server/reports/reportService";
import type { Actor } from "@/server/repositories/auditRepository";
import { customerService } from "@/server/services/customerService";
import { daybookService } from "@/server/services/daybookService";
import { expenseCategoryService } from "@/server/services/expenseCategoryService";
import { expenseService } from "@/server/services/expenseService";
import { productService } from "@/server/services/productService";
import { saleCorrectionService } from "@/server/services/saleCorrectionService";
import { saleService } from "@/server/services/saleService";
import { toBusinessDate } from "@/shared/date";
import { monthsOfYear, toAd, toBs } from "@/shared/nepaliDate";
import { REPORTS, type ReportSlug } from "@/shared/reports";
import { createCustomerSchema } from "@/shared/schemas/customer";
import { closeDaybookSchema, openDaybookSchema } from "@/shared/schemas/daybook";
import { createExpenseSchema } from "@/shared/schemas/expense";
import { createProductSchema } from "@/shared/schemas/product";
import { reportQuerySchema } from "@/shared/schemas/report";
import { createSaleSchema, returnSaleSchema } from "@/shared/schemas/sale";
import { useTestDatabase } from "./db";

useTestDatabase();

const DAY = "2026-04-14"; // 1 Baisakh 2083
let admin: Actor;
let customerId: string;

const request = () => ({ key: randomUUID() as string, route: "test" });

const build = (slug: ReportSlug, extra: Record<string, unknown> = {}) =>
  reportService.build(
    slug,
    reportQuerySchema.parse({
      startDate: DAY,
      endDate: toBusinessDate(),
      year: 2083,
      month: 1,
      yearType: "calendar",
      customerId,
      ...extra,
    }),
  );

beforeAll(async () => {
  const user = await User.create({ fullName: "राम Boss", username: "boss", passwordHash: "x", role: "ADMIN" });
  admin = { id: user._id.toString(), role: "ADMIN", ipAddress: "test" };
  customerId = (
    await customerService.create(
      createCustomerSchema.parse({ name: "हरि प्रसाद क्षेत्री", phone: "9800000000" }),
      admin,
      request(),
    )
  ).id;
  const product = await productService.create(
    createProductSchema.parse({
      name: "चामल Rice",
      unit: "kg",
      initialStockMilli: 100_000,
      defaultSellingPricePaisa: 10_000,
    }),
    admin,
    request(),
  );
  await daybookService.open(
    openDaybookSchema.parse({
      businessDate: DAY,
      openingBalances: { cashPaisa: 100_000, qrPaisa: 0, bankPaisa: 0 },
    }),
    admin,
  );

  // 5 kg at 110, 200 in cash and the rest on credit, then 1 kg returned
  const sale = await saleService.create(
    createSaleSchema.parse({
      customerId,
      items: [{ productId: product.id, quantityMilli: 5000, actualSellingPricePaisa: 11_000 }],
      payments: [{ method: "CASH", amountPaisa: 20_000 }],
      creditAmountPaisa: 35_000,
    }),
    admin,
    request(),
  );
  await saleCorrectionService.returnItems(
    sale.id,
    returnSaleSchema.parse({
      items: [{ line: 0, quantityMilli: 1000 }],
      refunds: { creditNotePaisa: 11_000 },
      reason: "Damaged bag",
    }),
    admin,
    request(),
  );
  const category = await expenseCategoryService.create({ name: "Tea" }, admin);
  await expenseService.create(
    createExpenseSchema.parse({ categoryId: category.id, description: "Morning tea", amountPaisa: 5_000, paymentMethod: "CASH" }),
    admin,
    request(),
  );
  const active = await daybookService.getActive("ADMIN");
  await daybookService.setClosing(active.daybook!.id, true, admin);
  await daybookService.close(
    active.daybook!.id,
    closeDaybookSchema.parse({ actualCashCountedPaisa: 114_000, varianceNotes: "Short by 10" }),
    admin,
    request(),
  );
});

const rowsOf = async (slug: ReportSlug, index = 0) => (await build(slug)).sections[index].rows;

describe("Nepali calendar", () => {
  it("converts both ways and starts the fiscal year in Shrawan", () => {
    expect(toBs(DAY)).toEqual({ year: 2083, month: 1, day: 1 });
    expect(toAd({ year: 2083, month: 4, day: 1 })).toBe("2026-07-17");
    const months = monthsOfYear(2083, "fiscal");
    expect(months[0]).toEqual({ year: 2083, month: 4 });
    expect(months[11]).toEqual({ year: 2084, month: 3 });
  });
});

describe("reports", () => {
  it("deducts returns on the day they happen", async () => {
    expect(await rowsOf("date-range-sales")).toMatchObject([
      { gross: 55_000, returns: 11_000, net: 44_000, cash: 20_000, credit: 35_000 },
    ]);
    expect(await rowsOf("product-sales")).toMatchObject([
      { quantity: 5000, returnedQuantity: 1000, revenue: 55_000, returned: 11_000, net: 44_000 },
    ]);
  });

  it("separates revenue from money actually received", async () => {
    const expected = { revenue: 44_000, collections: 20_000, expenses: 5_000, cashFlow: 15_000, creditChange: 24_000 };
    expect(await rowsOf("monthly-financial")).toMatchObject([expected]);
    const months = await rowsOf("yearly-financial");
    expect(months).toHaveLength(12);
    expect(months[0]).toMatchObject({ month: "Baisakh 2083", ...expected, receivables: 24_000 });
    expect(months[11]).toMatchObject({ revenue: 0, receivables: 24_000 });
  });

  it("shows what moved through each account", async () => {
    const report = await build("payment-methods");
    expect(report.sections[0].totals).toMatchObject({ CASH: 15_000, QR: 0, BANK: 0 });
  });

  it("agrees on what the customer owes", async () => {
    expect(await rowsOf("customer-credit")).toMatchObject([
      { opening: 0, credit: 35_000, repaid: 0, other: -11_000, closing: 24_000 },
    ]);
    expect((await rowsOf("customer-ledger")).at(-1)).toMatchObject({ balance: 24_000 });
    expect(await rowsOf("outstanding-dues")).toMatchObject([{ due: 24_000 }]);
  });

  it("reports the closing variance", async () => {
    expect(await rowsOf("cash-reconciliation")).toMatchObject([
      { expected: 115_000, counted: 114_000, variance: -1_000, note: "Short by 10" },
    ]);
    const sheet = await reportService.build(
      "daybook-closing",
      reportQuerySchema.parse({ startDate: DAY }),
    );
    expect(sheet.sections).toHaveLength(4);
  });

  it("exports every report to PDF and Excel", async () => {
    for (const { slug } of REPORTS) {
      const report = await build(slug);
      const [pdf, excel] = await Promise.all([toPdf(report), toExcel(report)]);
      expect(pdf.subarray(0, 4).toString(), slug).toBe("%PDF");
      expect(excel.subarray(0, 2).toString(), slug).toBe("PK");
    }
  }, 60_000);

  it("rejects a range that ends before it starts", async () => {
    await expect(build("date-range-sales", { endDate: "2026-01-01" })).rejects.toThrow(/after/);
  });
});
