import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { afterAll, beforeAll } from "vitest";
import { connectDb } from "@/server/db/connection";
import { initModels } from "@/server/db/models";

export function useTestDatabase() {
  let replicaSet: MongoMemoryReplSet;

  beforeAll(async () => {
    replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    process.env.MONGODB_URI = replicaSet.getUri("tamor_test");
    process.env.JWT_SECRET = "test-secret-".repeat(4);
    await connectDb();
    await initModels();
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await replicaSet?.stop();
  });
}
