"use client";

import { memo, useCallback } from "react";
import { SelectField, TextField } from "@/client/components/ui/Field";
import { FormDialog } from "@/client/components/ui/FormDialog";
import { useInventoryMutations } from "@/client/hooks/useInventory";
import { formatQuantity, UNITS } from "@/shared/quantity";
import type { CreateProductInput } from "@/shared/schemas/product";
import type { ProductDto } from "@/shared/types";
import { formatPrice, readProductForm } from "./productForm";

interface Props {
  product: ProductDto | null;
  onClose: () => void;
}

export const ProductFormDialog = memo(function ProductFormDialog({ product, onClose }: Props) {
  const { createProduct, updateProduct } = useInventoryMutations();

  const save = useCallback(
    async (form: FormData) => {
      const input = readProductForm(form, product);
      await (product
        ? updateProduct(product.id, input)
        : createProduct(input as CreateProductInput));
    },
    [product, createProduct, updateProduct],
  );

  return (
    <FormDialog title={product ? "Edit product" : "New product"} onSave={save} onClose={onClose}>
      <TextField label="Name" name="name" defaultValue={product?.name} required />
      <TextField label="SKU (optional)" name="sku" defaultValue={product?.sku ?? ""} />
      <TextField label="Category" name="category" defaultValue={product?.category ?? "General"} />
      <TextField
        label="Description (optional)"
        name="description"
        defaultValue={product?.description ?? ""}
      />
      {!product && (
        <>
          <SelectField label="Unit" name="unit" options={UNITS} />
          <TextField label="Opening stock" name="initialStock" inputMode="decimal" />
        </>
      )}
      <TextField
        label="Low-stock level"
        name="minStock"
        inputMode="decimal"
        defaultValue={formatQuantity(product?.minStockAlertMilli ?? 5000)}
      />
      <TextField
        label="Suggested price in NPR (optional)"
        name="price"
        inputMode="decimal"
        defaultValue={formatPrice(product?.defaultSellingPricePaisa)}
      />
    </FormDialog>
  );
});
