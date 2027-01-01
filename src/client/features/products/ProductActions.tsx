"use client";

import { memo, useCallback } from "react";
import { Button } from "@/client/components/ui/Button";
import { useSubmit } from "@/client/hooks/useSubmit";
import type { UpdateProductInput } from "@/shared/schemas/product";
import type { ProductDto } from "@/shared/types";

interface Props {
  product: ProductDto;
  onEdit: (product: ProductDto) => void;
  onMoveStock: (product: ProductDto) => void;
  onUpdate: (id: string, input: UpdateProductInput) => Promise<void>;
}

export const ProductActions = memo(function ProductActions({
  product,
  onEdit,
  onMoveStock,
  onUpdate,
}: Props) {
  const toggle = useCallback(
    () => onUpdate(product.id, { isActive: !product.isActive }),
    [product.id, product.isActive, onUpdate],
  );
  const { submit, isPending, error } = useSubmit(toggle);

  return (
    <>
      <Button variant="secondary" onClick={() => onMoveStock(product)}>
        Stock
      </Button>
      <Button variant="secondary" onClick={() => onEdit(product)}>
        Edit
      </Button>
      <Button variant="ghost" disabled={isPending} onClick={() => submit()}>
        {product.isActive ? "Deactivate" : "Activate"}
      </Button>
      {error && <span role="alert" className="text-red-700">{error}</span>}
    </>
  );
});
