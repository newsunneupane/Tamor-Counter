import type { CartLine } from "@/client/hooks/useCart";
import { rupeesToPaisa } from "@/shared/money";
import { quantityToMilli } from "@/shared/quantity";
import { PAYMENT_METHODS, saleTotals, type PaymentMethod } from "@/shared/sale";
import { createSaleSchema } from "@/shared/schemas/sale";

export interface PaymentDraft {
  discount: string;
  amounts: Record<PaymentMethod, string>;
  reference: string;
  onCredit: boolean;
}

export const EMPTY_PAYMENT: PaymentDraft = {
  discount: "",
  amounts: { CASH: "", QR: "", BANK: "" },
  reference: "",
  onCredit: false,
};

const toPaisa = (value: string) => (value.trim() ? rupeesToPaisa(value) : 0);

/** Turns the typed cart into numbers, reporting the first thing that stops the sale. */
export function summarize(lines: CartLine[], draft: PaymentDraft) {
  let problem: string | null = null;
  const items = lines.map((line) => {
    const quantityMilli = quantityToMilli(line.quantity);
    const price = rupeesToPaisa(line.price);
    if (!quantityMilli || quantityMilli < 0) problem ??= `Enter a quantity for ${line.name}`;
    if (price === null) problem ??= `Enter a price for ${line.name}`;
    return {
      productId: line.productId,
      quantityMilli: Math.max(quantityMilli ?? 0, 0),
      actualSellingPricePaisa: price ?? 0,
    };
  });

  const discount = toPaisa(draft.discount);
  const legs = PAYMENT_METHODS.map((method) => ({
    method,
    amountPaisa: toPaisa(draft.amounts[method]),
  }));
  if (discount === null || legs.some((leg) => leg.amountPaisa === null)) {
    problem ??= "Amounts must look like 500 or 500.50";
  }

  const totals = saleTotals(items, discount ?? 0);
  const paidPaisa = legs.reduce((sum, leg) => sum + (leg.amountPaisa ?? 0), 0);
  const remainingPaisa = totals.totalAmountPaisa - paidPaisa;
  if (totals.totalAmountPaisa < 0) problem ??= "Discount is more than the bill";

  return {
    ...totals,
    items,
    discountPaisa: discount ?? 0,
    payments: legs
      .filter((leg) => leg.amountPaisa)
      .map((leg) => ({
        method: leg.method,
        amountPaisa: leg.amountPaisa!,
        referenceNumber: leg.method === "CASH" ? "" : draft.reference,
      })),
    remainingPaisa,
    problem: problem as string | null,
  };
}

export function buildSale(
  summary: ReturnType<typeof summarize>,
  draft: PaymentDraft,
  customerId: string | null,
) {
  if (summary.problem) throw new Error(summary.problem);
  if (summary.remainingPaisa < 0) throw new Error("Payments are more than the total");
  if (summary.remainingPaisa > 0 && !draft.onCredit) {
    throw new Error("Enter the full payment, or put the rest on credit");
  }
  const result = createSaleSchema.safeParse({
    customerId,
    items: summary.items,
    discountPaisa: summary.discountPaisa,
    payments: summary.payments,
    creditAmountPaisa: draft.onCredit ? summary.remainingPaisa : 0,
  });
  if (!result.success) throw new Error(result.error.issues[0].message);
  return result.data;
}
