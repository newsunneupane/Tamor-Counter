import { z } from "zod";

const envSchema = z.object({
  MONGODB_URI: z.string().min(1, "MONGODB_URI is not set"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET needs at least 32 characters"),
  SESSION_TTL_HOURS: z.coerce.number().positive().default(12),
});

let cached: z.infer<typeof envSchema> | undefined;

/** Validated lazily so `next build` works without runtime secrets. */
export function env() {
  cached ??= envSchema.parse(process.env);
  return cached;
}
