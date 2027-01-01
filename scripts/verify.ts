import mongoose from "mongoose";
import { verifyLedger } from "../src/server/integrity/verifyLedger";

try {
  for (const { name, problems } of await verifyLedger()) {
    console.log(`${problems.length ? "FAIL" : "ok  "} ${name}`);
    for (const problem of problems) console.log(`       ${problem}`);
    if (problems.length) process.exitCode = 1;
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
