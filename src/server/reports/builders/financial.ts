import { CASH_MOVEMENT_EFFECTS, CASH_MOVEMENT_LABELS, type CashMovementType } from "@/shared/daybook";
import { monthName, monthRange } from "@/shared/nepaliDate";
import { PAYMENT_METHODS, type PaymentMethod } from "@/shared/sale";
import { reportRepository, type DateRange } from "../../repositories/reportRepository";
import type { Period } from "../period";
import { col, section, sumBy } from "../section";

interface Figures {
  revenue: number;
  collections: number;
  expenses: number;
  creditChange: number;
}

const NOTHING: Figures = { revenue: 0, collections: 0, expenses: 0, creditChange: 0 };

/** Revenue, money received, money spent and change in dues for every day with activity. */
async function figuresByDay(range: DateRange) {
  const [sales, returns, payments, expenses, dues] = await Promise.all([
    reportRepository.salesByDay(range),
    reportRepository.returns(range),
    reportRepository.paymentTotals(range),
    reportRepository.expenseTotals(range),
    reportRepository.receivableChanges(range),
  ]);

  const days = new Map<string, Figures>();
  const add = (date: string, key: keyof Figures, value: number) => {
    const day = days.get(date) ?? { ...NOTHING };
    day[key] += value;
    days.set(date, day);
  };

  for (const row of sales) add(row._id, "revenue", row.total);
  for (const row of returns) add(row.businessDate, "revenue", -row.refundAmountPaisa);
  for (const { _id, amount } of payments) {
    add(_id.date, "collections", _id.direction === "INFLOW" ? amount : -amount);
  }
  for (const { _id, amount } of expenses) add(_id.date, "expenses", amount);
  // Opening balances are carried in from before, not new credit
  for (const { _id, change } of dues) {
    if (_id.entryType !== "OPENING_BALANCE") add(_id.date, "creditChange", change);
  }
  return days;
}

const FIGURE_COLUMNS = [
  col.money("revenue", "Sales revenue"),
  col.money("collections", "Collections"),
  col.money("expenses", "Expenses"),
  col.money("cashFlow", "Net cash flow"),
  col.money("creditChange", "Change in dues"),
];

const toRow = (figures: Figures) => ({
  ...figures,
  cashFlow: figures.collections - figures.expenses,
});

export async function monthlyFinancial(period: Period) {
  const days = await figuresByDay(period);
  return [
    section(
      [col.date("date", "Date"), ...FIGURE_COLUMNS],
      [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, figures]) => ({ date, ...toRow(figures) })),
    ),
  ];
}

export async function yearlyFinancial(period: Period) {
  const [days, openingDues, dues] = await Promise.all([
    figuresByDay(period),
    reportRepository.receivablesBefore(period.start),
    reportRepository.receivableChanges(period),
  ]);

  let receivables = openingDues;
  const rows = period.months.map((month) => {
    const { start, end } = monthRange(month);
    const within = (date: string) => date >= start && date <= end;
    const total = { ...NOTHING };
    for (const [date, figures] of days) {
      if (!within(date)) continue;
      for (const key of Object.keys(total) as (keyof Figures)[]) total[key] += figures[key];
    }
    receivables += sumBy(dues, (row) => (within(row._id.date) ? row.change : 0));
    return { month: monthName(month), ...toRow(total), receivables };
  });

  return [
    section(
      [col.text("month", "Month"), ...FIGURE_COLUMNS, col.amount("receivables", "Dues at month end")],
      rows,
    ),
  ];
}

const ACCOUNT_OF: Record<PaymentMethod, "cashPaisa" | "qrPaisa" | "bankPaisa"> = {
  CASH: "cashPaisa",
  QR: "qrPaisa",
  BANK: "bankPaisa",
};

export async function paymentMethods(period: Period) {
  const [payments, expenses, movements] = await Promise.all([
    reportRepository.paymentTotals(period),
    reportRepository.expenseTotals(period),
    reportRepository.cashMovementTotals(period),
  ]);

  const flow = (label: string, amountFor: (method: PaymentMethod) => number) => ({
    flow: label,
    CASH: amountFor("CASH"),
    QR: amountFor("QR"),
    BANK: amountFor("BANK"),
  });
  const fromPayments = (sourceType: string) => (method: PaymentMethod) =>
    sumBy(payments, ({ _id, amount }) => {
      if (_id.sourceType !== sourceType || _id.method !== method) return 0;
      return _id.direction === "INFLOW" ? amount : -amount;
    });

  const rows = [
    flow("Sales", fromPayments("SALE")),
    flow("Customer repayments", fromPayments("CUSTOMER_REPAYMENT")),
    flow("Refunds", fromPayments("SALE_REFUND")),
    flow("Expenses", (method) =>
      0 - sumBy(expenses, (row) => (row._id.method === method ? row.amount : 0)),
    ),
    ...movements.map((movement) => {
      const type = movement._id as CashMovementType;
      return flow(
        CASH_MOVEMENT_LABELS[type],
        (method) => (CASH_MOVEMENT_EFFECTS[type][ACCOUNT_OF[method]] ?? 0) * movement.amount,
      );
    }),
  ];

  return [
    section(
      [
        col.text("flow", "Money in (+) and out (-)"),
        ...PAYMENT_METHODS.map((method) =>
          col.money(method, method === "QR" ? "QR" : method === "CASH" ? "Cash" : "Bank"),
        ),
      ],
      rows,
    ),
  ];
}
