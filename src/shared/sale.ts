export const PAYMENT_METHODS = ["CASH", "QR", "BANK"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  CASH: "Cash",
  QR: "QR / Fonepay",
  BANK: "Bank",
};

export const CUSTOMER_STATUSES = ["ACTIVE", "INACTIVE", "BLOCKED"] as const;
export type CustomerStatus = (typeof CUSTOMER_STATUSES)[number];

export const LEDGER_TYPES = [
  "OPENING_BALANCE",
  "CREDIT_SALE",
  "REPAYMENT",
  "RETURN_CREDIT",
  "RETURN_REVERSAL",
  "REPAYMENT_REVERSAL",
  "ADJUSTMENT",
  "REVERSAL",
] as const;
export type LedgerType = (typeof LEDGER_TYPES)[number];

export const LEDGER_LABELS: Record<LedgerType, string> = {
  OPENING_BALANCE: "Opening balance",
  CREDIT_SALE: "Credit sale",
  REPAYMENT: "Repayment",
  RETURN_CREDIT: "Return",
  RETURN_REVERSAL: "Return undone",
  REPAYMENT_REVERSAL: "Repayment reversed",
  ADJUSTMENT: "Adjustment",
  REVERSAL: "Reversal",
};

/** Rounded half up to the nearest paisa. BigInt keeps large products exact. */
export const lineSubtotal = (quantityMilli: number, pricePaisa: number) =>
  Number((BigInt(quantityMilli) * BigInt(pricePaisa) + BigInt(500)) / BigInt(1000));

export function saleTotals(
  items: readonly { quantityMilli: number; actualSellingPricePaisa: number }[],
  discountPaisa: number,
) {
  const subtotalPaisa = items.reduce(
    (sum, item) => sum + lineSubtotal(item.quantityMilli, item.actualSellingPricePaisa),
    0,
  );
  return { subtotalPaisa, totalAmountPaisa: subtotalPaisa - discountPaisa };
}

export const SALE_STATUSES = ["COMPLETED", "PARTIALLY_RETURNED", "RETURNED", "REVERSED"] as const;
export type SaleStatus = (typeof SALE_STATUSES)[number];

export const SALE_STATUS_LABELS: Record<SaleStatus, string> = {
  COMPLETED: "Completed",
  PARTIALLY_RETURNED: "Part returned",
  RETURNED: "Returned",
  REVERSED: "Reversed",
};

export const REFUND_KEYS = ["creditNotePaisa", "cashPaisa", "qrPaisa", "bankPaisa"] as const;
export type RefundKey = (typeof REFUND_KEYS)[number];

export const REFUND_LABELS: Record<RefundKey, string> = {
  creditNotePaisa: "Reduce customer due",
  cashPaisa: "Cash",
  qrPaisa: "QR / Fonepay",
  bankPaisa: "Bank",
};

const divideRounded = (a: number, b: number, divisor: number) =>
  Number((BigInt(a) * BigInt(b) * BigInt(2) + BigInt(divisor)) / (BigInt(divisor) * BigInt(2)));

interface ReturnableSale {
  items: readonly { quantityMilli: number; returnedQuantityMilli: number; lineSubtotalPaisa: number }[];
  subtotalPaisa: number;
  totalAmountPaisa: number;
  returnedAmountPaisa: number;
}

/**
 * Refund for returning `quantities` (one per sale line). The bill discount is shared in
 * proportion, and working from the running total means a full return refunds exactly what was paid.
 */
export function refundFor(sale: ReturnableSale, quantities: readonly number[]) {
  if (!sale.subtotalPaisa) return 0;
  const returnedSubtotal = sale.items.reduce(
    (sum, item, index) =>
      sum +
      divideRounded(
        item.lineSubtotalPaisa,
        item.returnedQuantityMilli + (quantities[index] ?? 0),
        item.quantityMilli,
      ),
    0,
  );
  const returnedSoFar = divideRounded(sale.totalAmountPaisa, returnedSubtotal, sale.subtotalPaisa);
  return returnedSoFar - sale.returnedAmountPaisa;
}

/**
 * How much of a refund must come off the customer's due before any money is handed back:
 * the credit still unpaid on this sale, limited to what the customer still owes.
 */
export const requiredCreditNote = (
  refundPaisa: number,
  sale: { payments: { creditPaisa: number }; creditReturnedPaisa: number },
  customerDuePaisa: number,
) =>
  Math.max(0, Math.min(refundPaisa, sale.payments.creditPaisa - sale.creditReturnedPaisa, customerDuePaisa));
