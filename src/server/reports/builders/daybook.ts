import {
  ACCOUNT_LABELS,
  ACCOUNTS,
  CASH_MOVEMENT_LABELS,
  type CashMovementType,
} from "@/shared/daybook";
import { AppError } from "../../http/errors";
import { reportRepository } from "../../repositories/reportRepository";
import type { Period } from "../period";
import { col, section, statement } from "../section";

export async function daybookClosing(period: Period) {
  const daybook = await reportRepository.daybookByDate(period.start);
  const closing = daybook?.closingSummary;
  if (!daybook || daybook.status !== "CLOSED" || !closing) {
    throw new AppError(404, "NOT_CLOSED", "There is no closed daybook for that date");
  }
  const names = await reportRepository.userNames(
    [daybook.openedBy, daybook.closedBy].filter((id) => id != null),
  );
  const nameOf = (id: unknown) => names.get(String(id)) ?? "Unknown user";
  const activity = closing.activity;

  return [
    section(
      [col.text("item", "Account"), col.amount("opening", "Opening"), col.amount("expected", "Expected closing")],
      ACCOUNTS.map((account) => ({
        item: ACCOUNT_LABELS[account],
        opening: daybook.openingBalances[account],
        expected: closing.expected[account],
      })),
      "Balances",
    ),
    statement("Summary of the day", [
      ["Sales", activity?.salesTotalPaisa ?? 0],
      ["Of which on credit", activity?.creditSalesPaisa ?? 0],
      ["Customer repayments", activity?.repaymentsPaisa ?? 0],
      ["Returns", activity?.returnsPaisa ?? 0],
      ["Expenses", activity?.expensesPaisa ?? 0],
      ...(closing.movementTotals ?? []).map((movement): [string, number] => [
        CASH_MOVEMENT_LABELS[movement.type as CashMovementType],
        movement.amountPaisa ?? 0,
      ]),
    ]),
    statement("Cash count", [
      ["Expected cash", closing.expected.cashPaisa],
      ["Counted cash", closing.actualCashCountedPaisa],
      ["Variance (short is negative)", closing.cashVariancePaisa],
    ]),
    section(
      [col.text("item", "Item"), col.text("detail", "Detail")],
      [
        { item: "Sales count", detail: String(activity?.salesCount ?? 0) },
        { item: "Variance note", detail: closing.varianceNotes ?? "None" },
        { item: "Opened by", detail: nameOf(daybook.openedBy) },
        { item: "Closed by", detail: nameOf(daybook.closedBy) },
        { item: "Signature", detail: "" },
      ],
      "Sign-off",
    ),
  ];
}

export async function cashReconciliation(period: Period) {
  const daybooks = await reportRepository.closedDaybooks(period);
  const names = await reportRepository.userNames(
    daybooks.map((daybook) => daybook.closedBy).filter((id) => id != null),
  );

  return [
    section(
      [
        col.date("date", "Date"),
        col.amount("expected", "Expected cash"),
        col.amount("counted", "Counted cash"),
        col.money("variance", "Variance"),
        col.text("note", "Note"),
        col.text("by", "Closed by"),
      ],
      daybooks.map((daybook) => ({
        date: daybook.businessDate,
        expected: daybook.closingSummary!.expected.cashPaisa,
        counted: daybook.closingSummary!.actualCashCountedPaisa,
        variance: daybook.closingSummary!.cashVariancePaisa,
        note: daybook.closingSummary!.varianceNotes ?? "",
        by: names.get(String(daybook.closedBy)) ?? "Unknown user",
      })),
    ),
  ];
}
