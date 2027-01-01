import mongoose from "mongoose";
import { hashPassword } from "../src/server/auth/password";
import { connectDb } from "../src/server/db/connection";
import { initModels } from "../src/server/db/models";
import { User } from "../src/server/db/models/user";
import { createUserSchema } from "../src/shared/schemas/user";

async function seed() {
  const admin = createUserSchema.parse({
    fullName: process.env.SEED_ADMIN_FULL_NAME,
    username: process.env.SEED_ADMIN_USERNAME,
    password: process.env.SEED_ADMIN_PASSWORD,
    role: "ADMIN",
  });

  await connectDb();
  await initModels();

  if (await User.exists({ username: admin.username })) {
    console.log(`User "${admin.username}" already exists. Nothing changed.`);
    return;
  }
  const { password, email, ...fields } = admin;
  await User.create({ ...fields, passwordHash: await hashPassword(password) });
  console.log(`Admin "${admin.username}" created.`);
}

try {
  await seed();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
