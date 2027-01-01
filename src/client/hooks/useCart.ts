"use client";

import { useCallback, useEffect, useState } from "react";
import { formatQuantity, MILLI_PER_UNIT, quantityToMilli, type Unit } from "@/shared/quantity";
import { paisaToRupees } from "@/shared/money";
import type { ProductDto } from "@/shared/types";

export interface CartLine {
  productId: string;
  name: string;
  unit: Unit;
  stockMilli: number;
  quantity: string;
  price: string;
}

export type CartField = "quantity" | "price";

interface Cart {
  /** Idempotency key: stays the same until the sale succeeds or the cart is cleared */
  key: string;
  lines: CartLine[];
}

const STORAGE_KEY = "tamor_cart";
const emptyCart = (): Cart => ({ key: crypto.randomUUID(), lines: [] });

function addProduct(lines: CartLine[], product: ProductDto): CartLine[] {
  const existing = lines.find((line) => line.productId === product.id);
  if (!existing) {
    const price = product.defaultSellingPricePaisa;
    return [
      ...lines,
      {
        productId: product.id,
        name: product.name,
        unit: product.unit,
        stockMilli: product.currentStockMilli,
        quantity: "1",
        price: price === null ? "" : paisaToRupees(price),
      },
    ];
  }
  const milli = (quantityToMilli(existing.quantity) ?? 0) + MILLI_PER_UNIT;
  return lines.map((line) =>
    line === existing ? { ...line, quantity: formatQuantity(milli) } : line,
  );
}

/** Kept in sessionStorage so a reload or dropped connection cannot double-charge. */
export function useCart() {
  const [cart, setCart] = useState<Cart | null>(null);

  useEffect(() => {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    setCart(saved ? (JSON.parse(saved) as Cart) : emptyCart());
  }, []);
  useEffect(() => {
    if (cart) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  const setLines = useCallback(
    (change: (lines: CartLine[]) => CartLine[]) =>
      setCart((current) => current && { ...current, lines: change(current.lines) }),
    [],
  );
  const add = useCallback(
    (product: ProductDto) => setLines((lines) => addProduct(lines, product)),
    [setLines],
  );
  const update = useCallback(
    (productId: string, field: CartField, value: string) =>
      setLines((lines) =>
        lines.map((line) => (line.productId === productId ? { ...line, [field]: value } : line)),
      ),
    [setLines],
  );
  const remove = useCallback(
    (productId: string) => setLines((lines) => lines.filter((l) => l.productId !== productId)),
    [setLines],
  );
  const clear = useCallback(() => setCart(emptyCart()), []);

  return { cartKey: cart?.key, lines: cart?.lines ?? [], add, update, remove, clear };
}
