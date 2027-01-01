import mongoose from "mongoose";
import { env } from "../config/env";

const cache = globalThis as typeof globalThis & { __mongoose?: Promise<typeof mongoose> };

/** One pool per serverless instance, reused across invocations and hot reloads. */
export function connectDb() {
  cache.__mongoose ??= mongoose
    .connect(env().MONGODB_URI, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    })
    .catch((error) => {
      cache.__mongoose = undefined;
      throw error;
    });
  return cache.__mongoose;
}
