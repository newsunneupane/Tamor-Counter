import type { ClientSession } from "mongoose";
import { connectDb } from "./connection";

/** The driver retries transient write conflicts and unknown commit results. */
export async function withTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  const { connection } = await connectDb();
  return connection.transaction(work) as Promise<T>;
}
