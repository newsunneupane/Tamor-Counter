import { z } from "zod";
import { CUSTOMER_STATUSES, PAYMENT_METHODS } from "../sale";
import { pageSchema, searchSchema } from "./common";

const amountSchema = z.number().int().min(0).max(1_000_000_000_000);

const customerFields = {
  name: z.string().trim().min(2, "Name needs at least 2 characters").max(120),
  phone: z
    .string()
    .transform((value) => value.replace(/[\s()-]/g, ""))
    .pipe(z.string().regex(/^\+?\d{7,15}$/, "Enter a valid phone number")),
  address: z.string().trim().max(200).nullable(),
};

export const createCustomerSchema = z.object({
  ...customerFields,
  address: customerFields.address.default(null),
  openingBalancePaisa: amountSchema.default(0),
});

export const updateCustomerSchema = z
  .object({ ...customerFields, status: z.enum(CUSTOMER_STATUSES) })
  .partial();

export const listCustomersSchema = searchSchema.extend({
  dues: z.stringbool().default(false),
});

export const repaymentSchema = z.object({
  amountPaisa: amountSchema.positive("Amount must be more than zero"),
  method: z.enum(PAYMENT_METHODS),
  referenceNumber: z.string().trim().max(60).default(""),
  notes: z.string().trim().max(300).default(""),
});

export const listLedgerSchema = pageSchema;

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type ListCustomersInput = z.infer<typeof listCustomersSchema>;
export type RepaymentInput = z.infer<typeof repaymentSchema>;
