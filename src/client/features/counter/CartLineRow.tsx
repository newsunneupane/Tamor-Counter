import { Trash2 } from "lucide-react";
import { memo } from "react";
import { Button } from "@/client/components/ui/Button";
import { TextField } from "@/client/components/ui/Field";
import type { CartField, CartLine } from "@/client/hooks/useCart";
import { formatMoney, rupeesToPaisa } from "@/shared/money";
import { formatQuantity, quantityToMilli } from "@/shared/quantity";
import { lineSubtotal } from "@/shared/sale";

interface Props {
  line: CartLine;
  onChange: (productId: string, field: CartField, value: string) => void;
  onRemove: (productId: string) => void;
}

export const CartLineRow = memo(function CartLineRow({ line, onChange, onRemove }: Props) {
  const quantity = quantityToMilli(line.quantity);
  const price = rupeesToPaisa(line.price);
  const isShort = quantity !== null && quantity > line.stockMilli;

  return (
    <li className="space-y-2 py-3">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-medium">{line.name}</p>
        <Button
          variant="ghost"
          aria-label={`Remove ${line.name}`}
          onClick={() => onRemove(line.productId)}
          className="px-3"
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <TextField
          label={`Quantity (${line.unit})`}
          inputMode="decimal"
          value={line.quantity}
          onChange={(event) => onChange(line.productId, "quantity", event.target.value)}
        />
        <TextField
          label="Price (NPR)"
          inputMode="decimal"
          value={line.price}
          onChange={(event) => onChange(line.productId, "price", event.target.value)}
        />
      </div>
      <div className="flex justify-between text-sm">
        <span className="text-red-700">
          {isShort && `Only ${formatQuantity(line.stockMilli)} ${line.unit} in stock`}
        </span>
        <span className="font-medium tabular-nums">
          {quantity !== null && price !== null ? formatMoney(lineSubtotal(quantity, price)) : "-"}
        </span>
      </div>
    </li>
  );
});
