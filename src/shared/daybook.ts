export const DAYBOOK_STATUSES = ["OPEN", "CLOSING", "CLOSED"] as const;
export type DaybookStatus = (typeof DAYBOOK_STATUSES)[number];

export const ACCOUNTS = ["cashPaisa", "qrPaisa", "bankPaisa", "receivablesPaisa"] as const;
export type Account = (typeof ACCOUNTS)[number];
export type Balances = Record<Account, number>;

export const ACCOUNT_LABELS: Record<Account, string> = {
  cashPaisa: "Cash in hand",
  qrPaisa: "QR clearing",
  bankPaisa: "Bank",
  receivablesPaisa: "Customer dues",
};

export const CASH_MOVEMENT_TYPES = [
  "CASH_DEPOSIT_TO_BANK",
  "CASH_WITHDRAWAL_FROM_BANK",
  "QR_TO_BANK_SETTLEMENT",
  "OWNER_CASH_INJECTION",
  "OWNER_DRAWING",
] as const;
export type CashMovementType = (typeof CASH_MOVEMENT_TYPES)[number];

export const CASH_MOVEMENT_LABELS: Record<CashMovementType, string> = {
  CASH_DEPOSIT_TO_BANK: "Deposit cash to bank",
  CASH_WITHDRAWAL_FROM_BANK: "Withdraw cash from bank",
  QR_TO_BANK_SETTLEMENT: "QR settled to bank",
  OWNER_CASH_INJECTION: "Owner adds cash",
  OWNER_DRAWING: "Owner takes cash",
};

/** How each movement changes the accounts: +1 money in, -1 money out. */
export const CASH_MOVEMENT_EFFECTS: Record<CashMovementType, Partial<Record<Account, 1 | -1>>> = {
  CASH_DEPOSIT_TO_BANK: { cashPaisa: -1, bankPaisa: 1 },
  CASH_WITHDRAWAL_FROM_BANK: { cashPaisa: 1, bankPaisa: -1 },
  QR_TO_BANK_SETTLEMENT: { qrPaisa: -1, bankPaisa: 1 },
  OWNER_CASH_INJECTION: { cashPaisa: 1 },
  OWNER_DRAWING: { cashPaisa: -1 },
};

export function applyMovements(
  opening: Balances,
  totals: readonly { type: CashMovementType; amountPaisa: number }[],
): Balances {
  const balances = { ...opening };
  for (const { type, amountPaisa } of totals) {
    for (const [account, sign] of Object.entries(CASH_MOVEMENT_EFFECTS[type])) {
      balances[account as Account] += sign * amountPaisa;
    }
  }
  return balances;
}
