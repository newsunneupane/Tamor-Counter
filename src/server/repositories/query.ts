import type { PageInput } from "@/shared/schemas/common";

export const skipFor = ({ page, limit }: PageInput) => (page - 1) * limit;

export const containsText = (value: string) =>
  new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");

/** Builds an update where `null` removes a field and `undefined` leaves it alone. */
export function toSetUnset(fields: Record<string, unknown>) {
  const entries = Object.entries(fields).filter(([, value]) => value !== undefined);
  const unset = entries.filter(([, value]) => value === null).map(([key]) => [key, 1]);
  return {
    $set: Object.fromEntries(entries.filter(([, value]) => value !== null)),
    ...(unset.length && { $unset: Object.fromEntries(unset) }),
  };
}
