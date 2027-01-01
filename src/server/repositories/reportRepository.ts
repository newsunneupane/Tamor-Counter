import { Types, type PipelineStage } from "mongoose";
import { dayBounds } from "@/shared/date";
import { connectDb } from "../db/connection";
import { AuditLog } from "../db/models/auditLog";
import { CashMovement } from "../db/models/cashMovement";
import { Customer, type CustomerRecord } from "../db/models/customer";
import { CustomerLedger, type LedgerRecord } from "../db/models/customerLedger";
import { Daybook, type DaybookRecord } from "../db/models/daybook";
import { Expense, type ExpenseRecord } from "../db/models/expense";
import { Payment } from "../db/models/payment";
import { Product, type ProductRecord } from "../db/models/product";
import { Sale, type SaleRecord } from "../db/models/sale";
import { SaleReturn } from "../db/models/saleReturn";
import { StockMovement } from "../db/models/stockMovement";
import { User } from "../db/models/user";
import { AppError } from "../http/errors";

/** Keeps a single request within serverless time and response limits. */
export const MAX_REPORT_ROWS = 3000;

export interface DateRange {
  start: string;
  end: string;
}

const inRange = ({ start, end }: DateRange) => ({ businessDate: { $gte: start, $lte: end } });
const posted = (range: DateRange) => ({ ...inRange(range), status: "POSTED" as const });
const liveSales = (range: DateRange) => ({ ...inRange(range), status: { $ne: "REVERSED" as const } });

function capped<T>(rows: T[]) {
  if (rows.length > MAX_REPORT_ROWS) {
    throw new AppError(400, "REPORT_TOO_LARGE", "Too many rows. Choose a shorter period.");
  }
  return rows;
}

const LIMIT = MAX_REPORT_ROWS + 1;

async function aggregate<T>(
  model: { aggregate: (pipeline: PipelineStage[]) => PromiseLike<unknown[]> },
  pipeline: PipelineStage[],
) {
  await connectDb();
  return (await model.aggregate(pipeline)) as T[];
}

export interface DailySales {
  _id: string;
  count: number;
  gross: number;
  discount: number;
  total: number;
  cash: number;
  qr: number;
  bank: number;
  credit: number;
}

const saleSums = {
  count: { $sum: 1 },
  gross: { $sum: "$subtotalPaisa" },
  discount: { $sum: "$discountPaisa" },
  total: { $sum: "$totalAmountPaisa" },
  cash: { $sum: "$paymentSummary.cashPaisa" },
  qr: { $sum: "$paymentSummary.qrPaisa" },
  bank: { $sum: "$paymentSummary.bankPaisa" },
  credit: { $sum: "$paymentSummary.creditPaisa" },
};

export interface SaleReturnRow {
  returnNumber: string;
  businessDate: string;
  refundAmountPaisa: number;
  reason: string;
  saleNumber: string;
}

export const reportRepository = {
  async sales(range: DateRange) {
    await connectDb();
    return capped(
      await Sale.find(liveSales(range)).sort({ createdAt: 1 }).limit(LIMIT).lean<SaleRecord[]>(),
    );
  },

  salesByDay: (range: DateRange) =>
    aggregate<DailySales>(Sale, [
      { $match: liveSales(range) },
      { $group: { _id: "$businessDate", ...saleSums } },
    ]),

  salesByCashier: (range: DateRange) =>
    aggregate<DailySales & { name: string }>(Sale, [
      { $match: liveSales(range) },
      { $group: { _id: "$cashierId", name: { $last: "$cashierNameSnapshot" }, ...saleSums } },
      { $sort: { total: -1 } },
    ]),

  salesByProduct: (range: DateRange) =>
    aggregate<{
      _id: Types.ObjectId;
      name: string;
      sku?: string;
      unit: string;
      quantity: number;
      min: number;
      max: number;
      revenue: number;
    }>(Sale, [
      { $match: liveSales(range) },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.productId",
          name: { $last: "$items.productNameSnapshot" },
          sku: { $last: "$items.skuSnapshot" },
          unit: { $last: "$items.unitSnapshot" },
          quantity: { $sum: "$items.quantityMilli" },
          min: { $min: "$items.actualSellingPricePaisa" },
          max: { $max: "$items.actualSellingPricePaisa" },
          revenue: { $sum: "$items.lineSubtotalPaisa" },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: LIMIT },
    ]).then(capped),

  returnsByProduct: (range: DateRange) =>
    aggregate<{ _id: Types.ObjectId; name: string; quantity: number; value: number }>(SaleReturn, [
      { $match: inRange(range) },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.productId",
          name: { $last: "$items.productNameSnapshot" },
          quantity: { $sum: "$items.quantityMilli" },
          value: { $sum: "$items.valuePaisa" },
        },
      },
    ]),

  returns: (range: DateRange) =>
    aggregate<SaleReturnRow>(SaleReturn, [
      { $match: inRange(range) },
      { $sort: { createdAt: 1 } },
      { $limit: LIMIT },
      { $lookup: { from: Sale.collection.name, localField: "saleId", foreignField: "_id", as: "sale" } },
      { $set: { saleNumber: { $first: "$sale.saleNumber" } } },
    ]).then(capped),

  priceVariations: (range: DateRange) =>
    aggregate<{
      saleNumber: string;
      businessDate: string;
      cashierNameSnapshot: string;
      items: SaleRecord["items"][number];
    }>(Sale, [
      { $match: liveSales(range) },
      { $unwind: "$items" },
      {
        $match: {
          "items.defaultPriceSnapshotPaisa": { $ne: null },
          $expr: { $ne: ["$items.actualSellingPricePaisa", "$items.defaultPriceSnapshotPaisa"] },
        },
      },
      { $sort: { createdAt: 1 } },
      { $limit: LIMIT },
    ]).then(capped),

  async expenses(range: DateRange) {
    await connectDb();
    return capped(
      await Expense.find(inRange(range)).sort({ createdAt: 1 }).limit(LIMIT).lean<ExpenseRecord[]>(),
    );
  },

  expenseTotals: (range: DateRange) =>
    aggregate<{ _id: { date: string; category: string; method: string }; count: number; amount: number }>(
      Expense,
      [
        { $match: inRange(range) },
        {
          $group: {
            _id: { date: "$businessDate", category: "$categoryNameSnapshot", method: "$paymentMethod" },
            // A reversal cancels the expense it undoes
            count: { $sum: { $cond: [{ $lt: ["$amountPaisa", 0] }, -1, 1] } },
            amount: { $sum: "$amountPaisa" },
          },
        },
      ],
    ),

  paymentTotals: (range: DateRange) =>
    aggregate<{
      _id: { date: string; sourceType: string; direction: string; method: string };
      amount: number;
    }>(Payment, [
      { $match: posted(range) },
      {
        $group: {
          _id: {
            date: "$businessDate",
            sourceType: "$sourceType",
            direction: "$direction",
            method: "$method",
          },
          amount: { $sum: "$amountPaisa" },
        },
      },
    ]),

  cashMovementTotals: (range: DateRange) =>
    aggregate<{ _id: string; amount: number }>(CashMovement, [
      { $match: inRange(range) },
      { $group: { _id: "$movementType", amount: { $sum: "$amountPaisa" } } },
    ]),

  /** Change in what customers owe, per customer and entry type. */
  ledgerTotals: (filter: Record<string, unknown>) =>
    aggregate<{ _id: { customerId: Types.ObjectId; entryType: string }; change: number }>(
      CustomerLedger,
      [
        { $match: filter },
        {
          $group: {
            _id: { customerId: "$customerId", entryType: "$entryType" },
            change: { $sum: { $subtract: ["$debitPaisa", "$creditPaisa"] } },
          },
        },
      ],
    ),

  receivableChanges: (range: DateRange) =>
    aggregate<{ _id: { date: string; entryType: string }; change: number }>(CustomerLedger, [
      { $match: inRange(range) },
      {
        $group: {
          _id: { date: "$businessDate", entryType: "$entryType" },
          change: { $sum: { $subtract: ["$debitPaisa", "$creditPaisa"] } },
        },
      },
    ]),

  async receivablesBefore(date: string) {
    const [row] = await aggregate<{ total: number }>(CustomerLedger, [
      { $match: { businessDate: { $lt: date } } },
      { $group: { _id: null, total: { $sum: { $subtract: ["$debitPaisa", "$creditPaisa"] } } } },
    ]);
    return row?.total ?? 0;
  },

  async ledger(customerId: string, range: DateRange) {
    await connectDb();
    return capped(
      await CustomerLedger.find({ customerId, ...inRange(range) })
        .sort({ createdAt: 1, _id: 1 })
        .limit(LIMIT)
        .lean<LedgerRecord[]>(),
    );
  },

  async customer(id: string) {
    await connectDb();
    return Customer.findById(id).lean<CustomerRecord>();
  },

  async customers(filter: Record<string, unknown>) {
    await connectDb();
    return capped(await Customer.find(filter).sort({ name: 1 }).limit(LIMIT).lean<CustomerRecord[]>());
  },

  lastPayments: () =>
    aggregate<{ _id: Types.ObjectId; date: string }>(Payment, [
      {
        $match: {
          sourceType: "CUSTOMER_REPAYMENT",
          status: "POSTED",
          reversalOfId: null,
          reversedById: null,
        },
      },
      { $group: { _id: "$customerId", date: { $max: "$businessDate" } } },
    ]),

  async products() {
    await connectDb();
    return capped(
      await Product.find({ isActive: true }).sort({ name: 1 }).limit(LIMIT).lean<ProductRecord[]>(),
    );
  },

  stockMovements: (range: DateRange) =>
    aggregate<{
      createdAt: Date;
      movementType: string;
      quantityChangeMilli: number;
      previousStockMilli: number;
      newStockMilli: number;
      reason: string;
      product?: string;
      user?: string;
    }>(StockMovement, [
      { $match: inRange(range) },
      { $sort: { createdAt: 1 } },
      { $limit: LIMIT },
      { $lookup: { from: Product.collection.name, localField: "productId", foreignField: "_id", as: "p" } },
      { $lookup: { from: User.collection.name, localField: "performedBy", foreignField: "_id", as: "u" } },
      { $set: { product: { $first: "$p.name" }, user: { $first: "$u.fullName" } } },
    ]).then(capped),

  async daybookByDate(businessDate: string) {
    await connectDb();
    return Daybook.findOne({ businessDate }).lean<DaybookRecord>();
  },

  async closedDaybooks(range: DateRange) {
    await connectDb();
    return capped(
      await Daybook.find({ ...inRange(range), status: "CLOSED" })
        .sort({ businessDate: 1 })
        .limit(LIMIT)
        .lean<DaybookRecord[]>(),
    );
  },

  async userNames(ids: readonly Types.ObjectId[]) {
    await connectDb();
    const users = await User.find({ _id: { $in: ids } }, { fullName: 1 }).lean();
    return new Map(users.map((user) => [user._id.toString(), user.fullName]));
  },

  auditLogs({ start, end }: DateRange) {
    const { from, to } = dayBounds(start, end);
    return aggregate<{
      createdAt: Date;
      userRole: string;
      action: string;
      entityType: string;
      entityId: Types.ObjectId;
      previousValues?: Record<string, unknown>;
      newValues?: Record<string, unknown>;
      reason?: string;
      user?: string;
    }>(AuditLog, [
      { $match: { createdAt: { $gte: from, $lte: to } } },
      { $sort: { createdAt: 1 } },
      { $limit: LIMIT },
      { $lookup: { from: User.collection.name, localField: "userId", foreignField: "_id", as: "u" } },
      { $set: { user: { $first: "$u.fullName" } } },
    ]).then(capped);
  },
};
