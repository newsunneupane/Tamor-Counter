import type { Types } from "mongoose";
import { ACCOUNT_LABELS, ACCOUNTS } from "@/shared/daybook";
import { MANUAL_MOVEMENT_TYPES } from "@/shared/inventory";
import { formatMoney } from "@/shared/money";
import { formatQuantity } from "@/shared/quantity";
import { lineSubtotal } from "@/shared/sale";
import { connectDb } from "../db/connection";
import { AuditLog } from "../db/models/auditLog";
import { CashMovement } from "../db/models/cashMovement";
import { Customer } from "../db/models/customer";
import { CustomerLedger } from "../db/models/customerLedger";
import { Daybook, type DaybookRecord } from "../db/models/daybook";
import { Expense } from "../db/models/expense";
import { Payment } from "../db/models/payment";
import { Product } from "../db/models/product";
import { Sale, type SaleRecord } from "../db/models/sale";
import { SaleReturn } from "../db/models/saleReturn";
import { StockMovement } from "../db/models/stockMovement";
import { currentBalances } from "../services/daybookLedger";

type Total<Id = Types.ObjectId> = { _id: Id; total: number };

const byId = <T extends { _id: unknown }>(rows: T[]) =>
  new Map(rows.map((row) => [String(row._id), row]));

async function stockProblems() {
  const [products, sums, broken] = await Promise.all([
    Product.find().lean(),
    StockMovement.aggregate<Total>([
      { $group: { _id: "$productId", total: { $sum: "$quantityChangeMilli" } } },
    ]),
    StockMovement.find({
      $expr: { $ne: [{ $add: ["$previousStockMilli", "$quantityChangeMilli"] }, "$newStockMilli"] },
    }).lean(),
  ]);
  const moved = byId(sums);

  const problems = broken.map((movement) => `Stock movement ${movement._id}: before plus change is not after`);
  for (const product of products) {
    const total = moved.get(String(product._id))?.total ?? 0;
    if (total !== product.currentStockMilli) {
      problems.push(
        `${product.name}: stock is ${formatQuantity(product.currentStockMilli)} but its movements add up to ${formatQuantity(total)}`,
      );
    }
  }
  return problems;
}

async function customerProblems() {
  const [customers, sums] = await Promise.all([
    Customer.find().lean(),
    CustomerLedger.aggregate<Total>([
      { $group: { _id: "$customerId", total: { $sum: { $subtract: ["$debitPaisa", "$creditPaisa"] } } } },
    ]),
  ]);
  const ledger = byId(sums);

  return customers.flatMap((customer) => {
    const problems: string[] = [];
    const due = customer.outstandingBalancePaisa;
    const total = ledger.get(String(customer._id))?.total ?? 0;
    if (total !== due) {
      problems.push(`${customer.name}: due is ${formatMoney(due)} but the ledger says ${formatMoney(total)}`);
    }
    if (customer.openingBalancePaisa + customer.totalPurchasesPaisa - customer.totalPaidPaisa !== due) {
      problems.push(`${customer.name}: opening plus purchases less payments does not equal the due`);
    }
    return problems;
  });
}

const PAYMENT_KEYS = { CASH: "cashPaisa", QR: "qrPaisa", BANK: "bankPaisa" } as const;

function checkSale(sale: SaleRecord, received: Map<string, number>, returnedPaisa: number) {
  const problems: string[] = [];
  const report = (message: string) => problems.push(`Sale ${sale.saleNumber}: ${message}`);
  const summary = sale.paymentSummary!;

  const subtotal = sale.items.reduce(
    (sum, item) => sum + lineSubtotal(item.quantityMilli, item.actualSellingPricePaisa),
    0,
  );
  if (subtotal !== sale.subtotalPaisa) report("the lines do not add up to the subtotal");
  if (sale.subtotalPaisa - sale.discountPaisa !== sale.totalAmountPaisa) {
    report("subtotal less discount is not the total");
  }
  const split = summary.cashPaisa + summary.qrPaisa + summary.bankPaisa + summary.creditPaisa;
  if (split !== sale.totalAmountPaisa) report("payments and credit do not add up to the total");

  for (const [method, key] of Object.entries(PAYMENT_KEYS)) {
    // A reversed sale keeps its summary, but its payments no longer count
    const expected = sale.status === "REVERSED" ? 0 : summary[key];
    if ((received.get(`${sale._id}:${method}`) ?? 0) !== expected) {
      report(`${method} payment records do not match the bill`);
    }
  }
  if (returnedPaisa !== (sale.returnedAmountPaisa ?? 0)) {
    report("returns do not add up to the returned amount");
  }
  return problems;
}

async function saleProblems() {
  const [payments, returns] = await Promise.all([
    Payment.aggregate<Total<{ saleId: Types.ObjectId; method: string }>>([
      { $match: { sourceType: "SALE", status: "POSTED" } },
      { $group: { _id: { saleId: "$saleId", method: "$method" }, total: { $sum: "$amountPaisa" } } },
    ]),
    SaleReturn.aggregate<Total>([
      { $group: { _id: "$saleId", total: { $sum: "$refundAmountPaisa" } } },
    ]),
  ]);
  const received = new Map(payments.map(({ _id, total }) => [`${_id.saleId}:${_id.method}`, total]));
  const returned = byId(returns);

  const problems: string[] = [];
  for await (const document of Sale.find().lean().cursor()) {
    const record = document as unknown as SaleRecord;
    problems.push(...checkSale(record, received, returned.get(String(record._id))?.total ?? 0));
  }
  return problems;
}

/** Closed days must still match their records, and each day must open where the last one closed. */
async function daybookProblems() {
  const daybooks = await Daybook.find().sort({ businessDate: 1 }).lean<DaybookRecord[]>();
  const problems: string[] = [];
  let previous: DaybookRecord["closingSummary"];

  for (const daybook of daybooks) {
    const report = (message: string) => problems.push(`Daybook ${daybook.businessDate}: ${message}`);
    if (previous) {
      const carried = { ...previous.expected, cashPaisa: previous.actualCashCountedPaisa };
      for (const account of ACCOUNTS) {
        if (daybook.openingBalances[account] !== carried[account]) {
          report(`${ACCOUNT_LABELS[account]} did not carry forward from the day before`);
        }
      }
    }
    previous = daybook.closingSummary;
    if (daybook.status !== "CLOSED" || !previous) continue;

    const { balances } = await currentBalances(daybook);
    for (const account of ACCOUNTS) {
      if (balances[account] !== previous.expected[account]) {
        report(
          `${ACCOUNT_LABELS[account]} closed at ${formatMoney(previous.expected[account])} but the records give ${formatMoney(balances[account])}`,
        );
      }
    }
    if (previous.actualCashCountedPaisa - previous.expected.cashPaisa !== previous.cashVariancePaisa) {
      report("the cash variance is not counted less expected");
    }
  }
  return problems;
}

/** Every record of money or stock must have its audit entry. */
async function auditProblems() {
  const onlyId = { _id: 1 };
  const [sales, expenses, movements, adjustments] = await Promise.all([
    Sale.find({}, onlyId).lean(),
    // A reversal is logged against the entry it undoes
    Expense.find({ reversalOfId: null }, onlyId).lean(),
    CashMovement.find({ reversalOfId: null }, onlyId).lean(),
    StockMovement.find({ movementType: { $in: MANUAL_MOVEMENT_TYPES } }, onlyId).lean(),
  ]);
  const audited = { Sale: sales, Expense: expenses, CashMovement: movements, StockMovement: adjustments };

  const problems: string[] = [];
  for (const [entityType, records] of Object.entries(audited)) {
    const known = new Set((await AuditLog.distinct("entityId", { entityType })).map(String));
    for (const { _id } of records) {
      if (!known.has(String(_id))) problems.push(`${entityType} ${_id}: no audit entry`);
    }
  }
  return problems;
}

const CHECKS = {
  Stock: stockProblems,
  "Customer dues": customerProblems,
  Sales: saleProblems,
  Daybooks: daybookProblems,
  "Audit trail": auditProblems,
};

/** Reads only. Run it while no one is posting, or a half-seen sale can look like a mismatch. */
export async function verifyLedger() {
  await connectDb();
  const results: { name: string; problems: string[] }[] = [];
  for (const [name, check] of Object.entries(CHECKS)) {
    results.push({ name, problems: await check() });
  }
  return results;
}
