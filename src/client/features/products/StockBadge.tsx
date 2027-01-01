import { memo } from "react";
import { Badge, type Tone } from "@/client/components/ui/Badge";
import type { ProductDto } from "@/shared/types";
import { formatStock } from "./productForm";

export const StockBadge = memo(function StockBadge({ product }: { product: ProductDto }) {
  const { currentStockMilli, minStockAlertMilli, unit } = product;
  const isOut = currentStockMilli === 0;
  const isLow = currentStockMilli <= minStockAlertMilli;
  const tone: Tone = isOut ? "danger" : isLow ? "warning" : "success";

  return (
    <Badge tone={tone}>
      {formatStock(currentStockMilli, unit)}
      {isLow && (isOut ? " · Out" : " · Low")}
    </Badge>
  );
});
