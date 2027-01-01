import { PAYMENT_LABELS, type PaymentMethod } from "@/shared/sale";
import { reportRepository } from "../../repositories/reportRepository";
import type { Period } from "../period";
import { col, groupBy, section, sumBy } from "../section";

export async function dailyExpenses(period: Period) {
  const expenses = await reportRepository.expenses(period);
  return [
    section(
      [
        col.text("number", "Expense"),
        col.datetime("time", "Time"),
        col.text("category", "Category"),
        col.text("description", "Description"),
        col.text("method", "Paid by"),
        col.money("amount", "Amount"),
        col.text("by", "Recorded by"),
      ],
      expenses.map((expense) => ({
        number: expense.expenseNumber,
        time: expense.createdAt.toISOString(),
        category: expense.categoryNameSnapshot,
        description: expense.description,
        method: PAYMENT_LABELS[expense.paymentMethod as PaymentMethod],
        amount: expense.amountPaisa,
        by: expense.recordedByName,
      })),
    ),
  ];
}

export async function expensesByCategory(period: Period) {
  const totals = await reportRepository.expenseTotals(period);
  const grandTotal = sumBy(totals, (row) => row.amount);

  const rows = [...groupBy(totals, (row) => row._id.category)].map(([category, group]) => {
    const paidBy = (method: PaymentMethod) =>
      sumBy(group, (row) => (row._id.method === method ? row.amount : 0));
    const total = sumBy(group, (row) => row.amount);
    return {
      category,
      count: sumBy(group, (row) => row.count),
      cash: paidBy("CASH"),
      qr: paidBy("QR"),
      bank: paidBy("BANK"),
      total,
      share: (total * 100) / grandTotal,
    };
  });

  return [
    section(
      [
        col.text("category", "Category"),
        col.count("count", "Expenses"),
        col.money("cash", "Cash"),
        col.money("qr", "QR"),
        col.money("bank", "Bank"),
        col.money("total", "Total"),
        col.percent("share", "Share"),
      ],
      rows.sort((a, b) => b.total - a.total),
    ),
  ];
}
