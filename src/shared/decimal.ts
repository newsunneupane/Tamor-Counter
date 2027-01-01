/** Converts a decimal string to an integer scaled by 10^places, without floating-point math. */
export function parseScaled(value: string, places: number): number | null {
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) return null;
  const [, sign, whole, fraction = ""] = match;
  if (fraction.length > places) return null;
  const total = Number(whole + fraction.padEnd(places, "0"));
  if (!Number.isSafeInteger(total)) return null;
  return sign && total !== 0 ? -total : total;
}

export function formatScaled(value: number, places: number): string {
  const digits = String(Math.abs(value)).padStart(places + 1, "0");
  return `${value < 0 ? "-" : ""}${digits.slice(0, -places)}.${digits.slice(-places)}`;
}
