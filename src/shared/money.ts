import { formatScaled, parseScaled } from "./decimal";

export function rupeesToPaisa(value: string): number | null {
  const paisa = parseScaled(value, 2);
  return paisa === null || paisa < 0 ? null : paisa;
}

export const paisaToRupees = (paisa: number) => formatScaled(paisa, 2);

// en-IN gives the lakh grouping used in Nepal
const moneyFormat = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** For display only; calculations stay in integer paisa. */
export const formatMoney = (paisa: number) => `NPR ${moneyFormat.format(paisa / 100)}`;

/** Without the currency, for tables whose heading already says it. */
export const formatAmount = (paisa: number) => moneyFormat.format(paisa / 100);
