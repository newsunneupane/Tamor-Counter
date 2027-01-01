import { formatScaled, parseScaled } from "./decimal";

/** Quantities are integers in thousandths of a unit: 1.5 kg is 1500. */
export const MILLI_PER_UNIT = 1000;
export const MAX_QUANTITY_MILLI = 1_000_000_000_000;

export const UNITS = ["pcs", "box", "packet", "dozen", "kg", "g", "ltr", "ml", "m"] as const;
export type Unit = (typeof UNITS)[number];

const FRACTIONAL_UNITS: readonly Unit[] = ["kg", "ltr", "m"];

export const isValidForUnit = (milli: number, unit: Unit) =>
  FRACTIONAL_UNITS.includes(unit) || milli % MILLI_PER_UNIT === 0;

export const wholeUnitMessage = (unit: Unit) => `Quantities in ${unit} must be whole numbers`;

export const quantityToMilli = (value: string) => parseScaled(value, 3);

export const formatQuantity = (milli: number) => formatScaled(milli, 3).replace(/\.?0+$/, "");
