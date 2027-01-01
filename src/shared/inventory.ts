export const MANUAL_MOVEMENT_TYPES = [
  "STOCK_RECEIVED",
  "DAMAGED_STOCK",
  "LOST_STOCK",
  "STOCK_ADJUSTMENT",
] as const;

export const MOVEMENT_TYPES = [
  ...MANUAL_MOVEMENT_TYPES,
  "INITIAL_STOCK",
  "STOCK_SOLD",
  "CUSTOMER_RETURN",
  "REVERSAL",
] as const;

export const REFERENCE_TYPES = ["SALE", "RETURN", "MANUAL", "REVERSAL"] as const;

export type ManualMovementType = (typeof MANUAL_MOVEMENT_TYPES)[number];
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export const MOVEMENT_LABELS: Record<MovementType, string> = {
  STOCK_RECEIVED: "Stock received",
  DAMAGED_STOCK: "Damaged",
  LOST_STOCK: "Lost",
  STOCK_ADJUSTMENT: "Count adjustment",
  INITIAL_STOCK: "Opening stock",
  STOCK_SOLD: "Sold",
  CUSTOMER_RETURN: "Customer return",
  REVERSAL: "Reversal",
};
