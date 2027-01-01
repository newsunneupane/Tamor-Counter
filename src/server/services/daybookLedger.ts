import type { ClientSession } from "mongoose";
import { ACCOUNT_LABELS, applyMovements, type Account } from "@/shared/daybook";
import type { PaymentMethod } from "@/shared/sale";
import type { DaybookActivity } from "@/shared/types";
import type { DaybookRecord } from "../db/models/daybook";
import { AppError } from "../http/errors";
import { cashMovementRepository } from "../repositories/cashMovementRepository";
import { daybookRepository } from "../repositories/daybookRepository";
import { expenseRepository } from "../repositories/expenseRepository";
import { ledgerRepository } from "../repositories/ledgerRepository";
import { paymentRepository } from "../repositories/paymentRepository";
import { saleRepository } from "../repositories/saleRepository";
import { saleReturnRepository } from "../repositories/saleReturnRepository";
import { toBalances } from "./daybookMapper";

const ACCOUNT_BY_METHOD: Record<PaymentMethod, Account> = {
  CASH: "cashPaisa",
  QR: "qrPaisa",
  BANK: "bankPaisa",
};

/**
 * Every money posting must call this first. It proves the daybook is open and makes the
 * transaction conflict with any other posting or closing on the same daybook.
 */
export async function lockOpenDaybook(session: ClientSession) {
  const daybook = await daybookRepository.transition(
    { status: "OPEN" },
    { $inc: { revision: 1 } },
    session,
  );
  if (!daybook) {
    throw new AppError(403, "DAYBOOK_CLOSED", "No daybook is open for transactions");
  }
  return daybook;
}

/** Opening balances plus everything posted so far. */
export async function currentBalances(daybook: DaybookRecord, session?: ClientSession) {
  const id = daybook._id.toString();
  // Sequential: a transaction session cannot run operations in parallel
  const movementTotals = await cashMovementRepository.totals(id, session);
  const paymentTotals = await paymentRepository.totals(id, session);
  const receivablesChange = await ledgerRepository.receivablesChange(id, session);
  const expenseTotals = await expenseRepository.totals(id, session);

  const balances = applyMovements(toBalances(daybook.openingBalances), movementTotals);
  for (const { method, direction, amountPaisa } of paymentTotals) {
    balances[ACCOUNT_BY_METHOD[method]] += direction === "INFLOW" ? amountPaisa : -amountPaisa;
  }
  for (const { method, amountPaisa } of expenseTotals) {
    balances[ACCOUNT_BY_METHOD[method]] -= amountPaisa;
  }
  balances.receivablesPaisa += receivablesChange;

  return { balances, movementTotals, paymentTotals, expenseTotals };
}

export async function daybookActivity(
  daybook: DaybookRecord,
  paymentTotals: Awaited<ReturnType<typeof currentBalances>>["paymentTotals"],
  session?: ClientSession,
): Promise<DaybookActivity> {
  const sales = await saleRepository.totals(daybook._id.toString(), session);
  const repaymentsPaisa = paymentTotals
    .filter((total) => total.sourceType === "CUSTOMER_REPAYMENT")
    .reduce((sum, total) => sum + total.amountPaisa, 0);
  const returnsPaisa = await saleReturnRepository.total(daybook._id.toString(), session);
  const expenses = await expenseRepository.totals(daybook._id.toString(), session);
  const expensesPaisa = expenses.reduce((sum, total) => sum + total.amountPaisa, 0);
  return { ...sales, repaymentsPaisa, returnsPaisa, expensesPaisa };
}

/** Run after posting money out: aborts the transaction if an account would go negative. */
export async function assertAccountsCovered(daybook: DaybookRecord, session: ClientSession) {
  const { balances } = await currentBalances(daybook, session);
  for (const account of Object.values(ACCOUNT_BY_METHOD)) {
    if (balances[account] < 0) {
      throw new AppError(
        409,
        "INSUFFICIENT_BALANCE",
        `${ACCOUNT_LABELS[account]} does not hold enough for this`,
      );
    }
  }
}
