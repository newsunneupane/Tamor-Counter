"use client";

import { memo, useCallback } from "react";
import { SelectField, TextField } from "@/client/components/ui/Field";
import { FormDialog } from "@/client/components/ui/FormDialog";
import { useInventoryMutations } from "@/client/hooks/useInventory";
import { MANUAL_MOVEMENT_TYPES, MOVEMENT_LABELS } from "@/shared/inventory";
import type { ProductDto } from "@/shared/types";
import { formatStock, readMovementForm } from "./productForm";

interface Props {
  product: ProductDto;
  onClose: () => void;
}

export const StockMovementDialog = memo(function StockMovementDialog({ product, onClose }: Props) {
  const { recordMovement } = useInventoryMutations();

  const save = useCallback(
    (form: FormData) => recordMovement(readMovementForm(form, product.id)),
    [product.id, recordMovement],
  );

  return (
    <FormDialog title={`Stock: ${product.name}`} onSave={save} onClose={onClose}>
      <p className="text-sm text-slate-500 sm:col-span-2">
        In stock: {formatStock(product.currentStockMilli, product.unit)}
      </p>
      <SelectField
        label="Type"
        name="movementType"
        options={MANUAL_MOVEMENT_TYPES}
        optionLabels={MOVEMENT_LABELS}
      />
      <TextField label={`Quantity (${product.unit})`} name="quantity" inputMode="decimal" required />
      <p className="text-sm text-slate-500 sm:col-span-2">
        For a count adjustment, use a minus sign to reduce stock.
      </p>
      <TextField label="Reason" name="reason" required />
    </FormDialog>
  );
});
