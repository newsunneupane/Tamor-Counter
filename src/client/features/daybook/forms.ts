import { rupeesToPaisa } from "@/shared/money";

export const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

export function amount(form: FormData, name: string, label: string) {
  const paisa = rupeesToPaisa(text(form, name));
  if (paisa === null) throw new Error(`${label} must be an amount such as 5000 or 5000.50`);
  return paisa;
}

export function parseWith<T>(
  schema: { safeParse: (v: unknown) => { success: boolean; data?: T; error?: { issues: { message: string }[] } } },
  value: unknown,
): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new Error(result.error!.issues[0].message);
  return result.data!;
}
