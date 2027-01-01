"use client";

import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Button } from "@/client/components/ui/Button";
import { Card } from "@/client/components/ui/Card";
import { ErrorMessage } from "@/client/components/ui/ErrorMessage";
import { PageHeader } from "@/client/components/ui/PageHeader";
import { ReceiptDialog } from "@/client/features/sales/ReceiptDialog";
import { useCart } from "@/client/hooks/useCart";
import { useActiveDaybook } from "@/client/hooks/useDaybook";
import { useCompleteSale } from "@/client/hooks/useSales";
import { useSubmit } from "@/client/hooks/useSubmit";
import { formatMoney } from "@/shared/money";
import type { CustomerDto, SaleDto } from "@/shared/types";
import { CartLineRow } from "./CartLineRow";
import { buildSale, EMPTY_PAYMENT, summarize } from "./checkout";
import { CustomerPicker } from "./CustomerPicker";
import { PaymentFields } from "./PaymentFields";
import { ProductPicker } from "./ProductPicker";

export function CounterView() {
  const { cartKey, lines, add, update, remove, clear } = useCart();
  const [draft, setDraft] = useState(EMPTY_PAYMENT);
  const [customer, setCustomer] = useState<CustomerDto | null>(null);
  const [receipt, setReceipt] = useState<SaleDto | null>(null);
  // Phones show either the products or the cart
  const [showCart, setShowCart] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const { active } = useActiveDaybook();
  const isOpen = active?.daybook?.status === "OPEN";
  const summary = useMemo(() => summarize(lines, draft), [lines, draft]);
  const completeSale = useCompleteSale();

  const reset = useCallback(() => {
    clear();
    setDraft(EMPTY_PAYMENT);
    setCustomer(null);
    setShowCart(false);
  }, [clear]);

  const complete = useCallback(async () => {
    if (!cartKey) return;
    const input = buildSale(summary, draft, customer?.id ?? null);
    setReceipt(await completeSale(input, cartKey));
    reset();
  }, [cartKey, summary, draft, customer, completeSale, reset]);
  const { submit, isPending, error } = useSubmit(complete);

  const handleSubmit = useCallback(
    (event: FormEvent) => {
      event.preventDefault();
      submit();
    },
    [submit],
  );
  const closeReceipt = useCallback(() => setReceipt(null), []);

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
        formRef.current?.requestSubmit();
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  const { totalAmountPaisa, remainingPaisa } = summary;

  return (
    <>
      <PageHeader title="Counter" />
      {active && !isOpen && (
        <ErrorMessage message="No daybook is open. Sales can be completed once an admin opens one." />
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_22rem]">
        <div className={showCart ? "hidden lg:block" : undefined}>
          <ProductPicker onAdd={add} />
        </div>

        <Card
          className={`p-4 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto ${showCart ? "" : "hidden lg:block"}`}
        >
          <form ref={formRef} method="post" onSubmit={handleSubmit} noValidate className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <Button variant="ghost" aria-label="Back to products" onClick={() => setShowCart(false)} className="px-2 lg:hidden">
                  <ArrowLeft className="size-4" />
                </Button>
                <h2 className="font-semibold">Cart</h2>
              </div>
              {lines.length > 0 && (
                <Button variant="ghost" onClick={reset}>
                  Clear
                </Button>
              )}
            </div>

            {lines.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">Tap a product to add it.</p>
            ) : (
              <>
                <ul className="divide-y divide-slate-100">
                  {lines.map((line) => (
                    <CartLineRow key={line.productId} line={line} onChange={update} onRemove={remove} />
                  ))}
                </ul>
                <dl className="flex items-baseline justify-between border-t border-slate-200 pt-3">
                  <dt className="font-medium">Total</dt>
                  <dd className="text-2xl font-semibold tabular-nums">{formatMoney(totalAmountPaisa)}</dd>
                </dl>
                <PaymentFields draft={draft} totalPaisa={totalAmountPaisa} onChange={setDraft} />
                <CustomerPicker customer={customer} onChange={setCustomer} />
                {remainingPaisa !== 0 && (
                  <p className="text-sm font-medium text-amber-700">
                    {remainingPaisa < 0
                      ? `Over by ${formatMoney(-remainingPaisa)}`
                      : `${draft.onCredit ? "On credit" : "Still to pay"}: ${formatMoney(remainingPaisa)}`}
                  </p>
                )}
                <ErrorMessage message={error} />
                <Button type="submit" disabled={isPending || !isOpen} className="w-full">
                  {isPending ? "Completing..." : "Complete sale (Ctrl+Enter)"}
                </Button>
              </>
            )}
          </form>
        </Card>
      </div>

      {!showCart && lines.length > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 border-t border-slate-200 bg-white p-3 lg:hidden">
          <Button className="w-full" onClick={() => setShowCart(true)}>
            View cart ({lines.length}) · {formatMoney(totalAmountPaisa)}
          </Button>
        </div>
      )}
      {receipt && <ReceiptDialog sale={receipt} onClose={closeReceipt} />}
    </>
  );
}
