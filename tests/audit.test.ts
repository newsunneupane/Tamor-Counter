import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { AuditLog } from "@/server/db/models/auditLog";
import { Product } from "@/server/db/models/product";
import { User } from "@/server/db/models/user";
import { assertSameOrigin } from "@/server/http/apiHandler";
import { verifyLedger } from "@/server/integrity/verifyLedger";
import type { Actor } from "@/server/repositories/auditRepository";
import { auditService } from "@/server/services/auditService";
import { customerService } from "@/server/services/customerService";
import { daybookService } from "@/server/services/daybookService";
import { productService } from "@/server/services/productService";
import { saleCorrectionService } from "@/server/services/saleCorrectionService";
import { saleService } from "@/server/services/saleService";
import { changedFields } from "@/shared/audit";
import { toBusinessDate } from "@/shared/date";
import { listAuditSchema } from "@/shared/schemas/audit";
import { createCustomerSchema } from "@/shared/schemas/customer";
import { closeDaybookSchema, openDaybookSchema } from "@/shared/schemas/daybook";
import { createProductSchema } from "@/shared/schemas/product";
import { createSaleSchema, returnSaleSchema } from "@/shared/schemas/sale";
import { useTestDatabase } from "./db";

useTestDatabase();

let admin: Actor;

const request = () => ({ key: randomUUID() as string, route: "test" });
const logs = (query: Record<string, unknown> = {}) => auditService.list(listAuditSchema.parse(query));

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
  const customer = await customerService.create(
    createCustomerSchema.parse({ name: "Hari", phone: "9800000000", openingBalancePaisa: 5_000 }),
    admin,
    request(),
  );
  const product = await productService.create(
    createProductSchema.parse({ name: "Rice", unit: "kg", initialStockMilli: 10_000 }),
    admin,
    request(),
  );
  const sale = await saleService.create(
    createSaleSchema.parse({
      customerId: customer.id,
      items: [{ productId: product.id, quantityMilli: 2000, actualSellingPricePaisa: 10_000 }],
      payments: [{ method: "CASH", amountPaisa: 5_000 }],
      creditAmountPaisa: 15_000,
    }),
    admin,
    request(),
  );
  await saleCorrectionService.returnItems(
    sale.id,
    returnSaleSchema.parse({
      items: [{ line: 0, quantityMilli: 500 }],
      refunds: { creditNotePaisa: 5_000 },
      reason: "Damaged bag",
    }),
    admin,
    request(),
  );
  const { daybook } = await daybookService.getActive("ADMIN");
  await daybookService.setClosing(daybook!.id, true, admin);
  await daybookService.close(
    daybook!.id,
    closeDaybookSchema.parse({ actualCashCountedPaisa: 105_000 }),
    admin,
    request(),
  );
});

describe("audit log", () => {
  it("lists newest first and filters by record, user and date", async () => {
    const all = await logs();
    expect(all.logs[0]).toMatchObject({ action: "DAYBOOK_CLOSED", userName: "Boss" });
    expect((await logs({ entityType: "Sale" })).logs.map((log) => log.action)).toEqual([
      "SALE_RETURNED",
      "SALE_CREATED",
    ]);
    expect((await logs({ userId: "65a100000000000000000009" })).meta.total).toBe(0);
    expect((await logs({ startDate: toBusinessDate() })).meta.total).toBe(all.meta.total);
    expect((await logs({ endDate: "2026-01-01" })).meta.total).toBe(0);
  });

  it("cannot be edited or deleted", async () => {
    await expect(AuditLog.updateMany({}, { reason: "x" })).rejects.toThrow(/cannot be changed/);
    await expect(AuditLog.deleteMany({})).rejects.toThrow(/cannot be changed/);
    const entry = (await AuditLog.findOne())!;
    await expect(entry.save()).rejects.toThrow(/cannot be changed/);
  });

  it("describes what changed in readable terms", () => {
    const before = { id: "1", status: "COMPLETED", totalAmountPaisa: 100, items: [{ quantityMilli: 1000 }] };
    const after = { ...before, status: "REVERSED", totalAmountPaisa: 250_000 };
    expect(changedFields(before, after)).toEqual([
      { field: "Status", before: "Completed", after: "Reversed" },
      { field: "Total amount", before: "1.00", after: "2,500.00" },
    ]);
  });
});

describe("books check", () => {
  const failures = async () =>
    (await verifyLedger()).filter((result) => result.problems.length).map((result) => result.name);

  it("passes on untouched records", async () => {
    expect(await failures()).toEqual([]);
  });

  it("notices stock changed behind the app's back", async () => {
    await Product.updateOne({ name: "Rice" }, { $inc: { currentStockMilli: 1000 } });
    expect(await failures()).toEqual(["Stock"]);
  });
});

describe("hardening", () => {
  it("blocks writes sent from another site", () => {
    const send = (method: string, origin?: string) => () =>
      assertSameOrigin(
        new Request("https://shop.test/api/sales", {
          method,
          headers: { host: "shop.test", ...(origin && { origin }) },
        }),
      );
    expect(send("POST", "https://shop.test")).not.toThrow();
    expect(send("POST")).not.toThrow();
    expect(send("GET", "https://evil.test")).not.toThrow();
    expect(send("POST", "https://evil.test")).toThrow(/another site/);
    expect(send("DELETE", "null")).toThrow(/another site/);
  });

  it("requires an idempotency key wherever money or stock is posted", () => {
    const api = path.join(process.cwd(), "src/app/api");
    const posting = [
      "sales",
      "sales/[id]/return",
      "sales/[id]/reverse",
      "expenses",
      "expenses/[id]/reverse",
      "customers",
      "customers/[id]/repayments",
      "cash-movements",
      "inventory/movements",
      "products",
      "daybooks/[id]/close",
      "cash-movements/[id]/reverse",
      "inventory/movements/[id]/reverse",
      "repayments/[id]/reverse",
      "returns/[id]/reverse",
    ];
    // Posts that are safe to repeat, or guarded by a unique index or a state change
    const exempt = [
      "auth/login",
      "auth/logout",
      "calendar",
      "daybooks/open",
      "daybooks/[id]/closing",
      "daybooks/[id]/reopen",
      "expense-categories",
      "users",
    ];
    const withPost = readdirSync(api, { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith("route.ts"))
      .filter((file) => /export const POST/.test(readFileSync(path.join(api, file), "utf8")))
      .map((file) => path.dirname(file).replaceAll("\\", "/"));

    // A new POST route must be added to one list or the other
    expect(withPost.sort()).toEqual([...posting, ...exempt].sort());
    for (const route of posting) {
      // reversalRoute asks for the key itself
      expect(readFileSync(path.join(api, route, "route.ts"), "utf8"), route).toMatch(
        /idempotencyFrom\(|reversalRoute\(/,
      );
    }
  });
});
