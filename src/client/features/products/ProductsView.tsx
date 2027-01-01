"use client";

import { Plus } from "lucide-react";
import { useCallback, useState, type ChangeEvent } from "react";
import { Badge } from "@/client/components/ui/Badge";
import { Button } from "@/client/components/ui/Button";
import { DataTable, type Column } from "@/client/components/ui/DataTable";
import { CheckboxField, SearchField } from "@/client/components/ui/Field";
import { PageHeader } from "@/client/components/ui/PageHeader";
import { useInventoryMutations, useProducts } from "@/client/hooks/useInventory";
import { usePagedSearch } from "@/client/hooks/usePagedSearch";
import type { ProductDto } from "@/shared/types";
import { ProductActions } from "./ProductActions";
import { ProductFormDialog } from "./ProductFormDialog";
import { formatPrice } from "./productForm";
import { StockBadge } from "./StockBadge";
import { StockMovementDialog } from "./StockMovementDialog";

const COLUMNS: Column<ProductDto>[] = [
  {
    header: "Product",
    cell: (product) => (
      <>
        <p className="font-medium">
          {product.name} {!product.isActive && <Badge tone="danger">Inactive</Badge>}
        </p>
        <p className="text-slate-500">
          {[product.sku, product.category].filter(Boolean).join(" · ")}
        </p>
      </>
    ),
  },
  { header: "Stock", cell: (product) => <StockBadge product={product} /> },
  {
    header: "Price (NPR)",
    cell: (product) => (
      <span className="tabular-nums">{formatPrice(product.defaultSellingPricePaisa) || "-"}</span>
    ),
  },
];

export function ProductsView() {
  const { search, debouncedSearch, page, setPage, onSearchChange } = usePagedSearch();
  const [lowStock, setLowStock] = useState(false);
  // undefined: dialog closed, null: creating
  const [editing, setEditing] = useState<ProductDto | null | undefined>(undefined);
  const [moving, setMoving] = useState<ProductDto | null>(null);

  const list = useProducts(debouncedSearch, page, lowStock);
  const { updateProduct } = useInventoryMutations();

  const handleLowStock = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      setLowStock(event.target.checked);
      setPage(1);
    },
    [setPage],
  );
  const closeForm = useCallback(() => setEditing(undefined), []);
  const closeMovement = useCallback(() => setMoving(null), []);
  const renderActions = useCallback(
    (product: ProductDto) => (
      <ProductActions
        product={product}
        onEdit={setEditing}
        onMoveStock={setMoving}
        onUpdate={updateProduct}
      />
    ),
    [updateProduct],
  );

  return (
    <>
      <PageHeader
        title="Products"
        description="Catalog and live stock"
        action={
          <Button onClick={() => setEditing(null)}>
            <Plus aria-hidden className="size-4" />
            New product
          </Button>
        }
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <SearchField label="Search by name or SKU" value={search} onChange={onSearchChange} />
        <CheckboxField label="Low stock only" checked={lowStock} onChange={handleLowStock} />
      </div>
      <DataTable
        columns={COLUMNS}
        actions={renderActions}
        list={list}
        emptyText="No products found."
        onPageChange={setPage}
      />
      {editing !== undefined && <ProductFormDialog product={editing} onClose={closeForm} />}
      {moving && <StockMovementDialog product={moving} onClose={closeMovement} />}
    </>
  );
}
