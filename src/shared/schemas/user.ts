import { z } from "zod";
import { ROLES } from "../constants";
import { searchSchema } from "./common";
import { usernameSchema } from "./auth";

// bcrypt ignores everything past 72 bytes
const passwordSchema = z
  .string()
  .min(8, "Password needs at least 8 characters")
  .refine((value) => new TextEncoder().encode(value).length <= 72, "Password is too long");

const permissionsSchema = z.object({
  canRecordExpenses: z.boolean().default(true),
  maxExpenseLimitPaisa: z.number().int().nonnegative().nullable().default(null),
  canRecordBankExpenses: z.boolean().default(false),
});

const fullNameSchema = z.string().trim().min(2, "Name needs at least 2 characters").max(100);
const emailSchema = z.email("Enter a valid email").trim().toLowerCase().nullable();

export const createUserSchema = z.object({
  fullName: fullNameSchema,
  username: usernameSchema,
  email: emailSchema.default(null),
  password: passwordSchema,
  role: z.enum(ROLES),
  permissions: permissionsSchema.prefault({}),
});

export const updateUserSchema = z
  .object({
    fullName: fullNameSchema,
    email: emailSchema,
    password: passwordSchema,
    role: z.enum(ROLES),
    permissions: permissionsSchema,
    isActive: z.boolean(),
  })
  .partial();

export const listUsersSchema = searchSchema;

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type ListUsersInput = z.infer<typeof listUsersSchema>;
