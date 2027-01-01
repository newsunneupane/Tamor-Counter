"use client";

import { memo, useEffect, useRef, type KeyboardEvent } from "react";
import { ErrorMessage } from "@/client/components/ui/ErrorMessage";
import { SearchField } from "@/client/components/ui/Field";
import { Pagination } from "@/client/components/ui/Pagination";
import { StockBadge } from "@/client/features/products/StockBadge";
import { useProducts } from "@/client/hooks/useInventory";
import { usePagedSearch } from "@/client/hooks/usePagedSearch";
import { formatMoney } from "@/shared/money";
import type { ProductDto } from "@/shared/types";

const ProductTile = memo(function ProductTile({
  product,
  onAdd,
}: {
  product: ProductDto;
  onAdd: (product: ProductDto) => void;
}) {
  const price = product.defaultSellingPricePaisa;
  return (
    <button
      type="button"
      disabled={product.currentStockMilli === 0}
      onClick={() => onAdd(product)}
      className="flex min-h-28 flex-col items-start justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition enabled:hover:border-emerald-600 enabled:active:scale-[0.98] disabled:opacity-50"
    >
      <span className="line-clamp-2 text-sm font-medium">{product.name}</span>
      <span className="text-sm text-slate-500 tabular-nums">
        {price === null ? "No set price" : formatMoney(price)}
      </span>
      <StockBadge product={product} />
    </button>
  );
});

export const ProductPicker = memo(function ProductPicker({
  onAdd,
}: {
  onAdd: (product: ProductDto) => void;
}) {
  const { search, debouncedSearch, page, setPage, onSearchChange } = usePagedSearch();
  const list = useProducts(debouncedSearch, page);
  const containerRef = useRef<HTMLDivElement>(null);
  // Admins also receive inactive products, which cannot be sold
  const products = list.items?.filter((product) => product.isActive);

  useEffect(() => {
    const focusSearch = (event: globalThis.KeyboardEvent) => {
      const typing = (event.target as HTMLElement).matches("input, select, textarea");
      if (event.key !== "/" || typing) return;
      event.preventDefault();
      containerRef.current?.querySelector("input")?.focus();
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  const addFirstMatch = (event: KeyboardEvent<HTMLDivElement>) => {
    const first = products?.find((product) => product.currentStockMilli > 0);
    if (event.key === "Enter" && first && search.trim() === debouncedSearch) onAdd(first);
  };

  return (
    <div ref={containerRef} className="space-y-3">
      <div onKeyDown={addFirstMatch}>
        <SearchField label="Search products ( / )" value={search} onChange={onSearchChange} />
      </div>
      <ErrorMessage message={list.error?.message} />
      {list.isLoading && <p className="text-sm text-slate-500">Loading...</p>}
      {products?.length === 0 && <p className="text-sm text-slate-500">No products found.</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
        {products?.map((product) => (
          <ProductTile key={product.id} product={product} onAdd={onAdd} />
        ))}
      </div>
      {list.meta && <Pagination meta={list.meta} onPageChange={setPage} />}
    </div>
  );
});
