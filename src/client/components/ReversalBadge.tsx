import { memo } from "react";
import type { ReversalState } from "@/shared/types";
import { Badge } from "./ui/Badge";

export const ReversalBadge = memo(function ReversalBadge({ state }: { state: ReversalState }) {
  if (!state) return null;
  return state === "REVERSED" ? <Badge tone="danger">Reversed</Badge> : <Badge>Reversal</Badge>;
});
