import { describe, expect, it } from "vitest";
import { AuditLog } from "@/server/db/models/auditLog";
import type { Actor } from "@/server/repositories/auditRepository";
import { authService } from "@/server/services/authService";
import { userService } from "@/server/services/userService";
import { rupeesToPaisa } from "@/shared/money";
import { createUserSchema, listUsersSchema } from "@/shared/schemas/user";
import { useTestDatabase } from "./db";

const actor: Actor = { id: "65a100000000000000000000", role: "ADMIN", ipAddress: "test" };
const password = "correct-horse-1";

const newUser = (username: string) =>
  createUserSchema.parse({ fullName: "Test User", username, password, role: "CASHIER" });

const login = (username: string, secret = password, ip = "1.1.1.1") =>
  authService.login({ username, password: secret }, ip);

useTestDatabase();

describe("money", () => {
  it("converts rupees to paisa exactly", () => {
    expect(rupeesToPaisa("35.5")).toBe(3550);
    expect(rupeesToPaisa("0.29")).toBe(29);
    expect(rupeesToPaisa("-1")).toBeNull();
    expect(rupeesToPaisa("1.234")).toBeNull();
  });
});

describe("users and auth", () => {
  it("creates a user with an audit entry and no password in the result", async () => {
    const user = await userService.create(newUser("sita"), actor);
    expect(user).not.toHaveProperty("passwordHash");
    expect(await AuditLog.countDocuments({ action: "USER_CREATED" })).toBe(1);
  });

  it("rejects a duplicate username and writes no audit entry for it", async () => {
    await expect(userService.create(newUser("sita"), actor)).rejects.toMatchObject({ code: 11000 });
    expect(await AuditLog.countDocuments({ action: "USER_CREATED" })).toBe(1);
  });

  it("ends a session when the user is deactivated or the password changes", async () => {
    const { id } = await userService.create(newUser("ram"), actor);
    const first = await login("ram");
    expect(await authService.resolveSession(first.token)).toMatchObject({ username: "ram" });

    await userService.update(id, { isActive: false }, actor);
    expect(await authService.resolveSession(first.token)).toBeNull();
    await expect(login("ram")).rejects.toMatchObject({ status: 401 });

    await userService.update(id, { isActive: true, password: "another-pass-2" }, actor);
    expect(await authService.resolveSession(first.token)).toBeNull();
  });

  it("locks out after five failed attempts", async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      await expect(login("sita", "wrong", "2.2.2.2")).rejects.toMatchObject({ status: 401 });
    }
    await expect(login("sita", password, "2.2.2.2")).rejects.toMatchObject({ status: 429 });
    await expect(login("sita")).resolves.toHaveProperty("token");
  });

  it("stops an admin from locking themselves out", async () => {
    await expect(userService.update(actor.id, { isActive: false }, actor)).rejects.toMatchObject({
      code: "SELF_LOCKOUT",
    });
  });

  it("treats search text literally", async () => {
    const { users } = await userService.list(listUsersSchema.parse({ search: ".*" }));
    expect(users).toHaveLength(0);
  });
});
