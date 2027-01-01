import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { HOME_BY_ROLE, type Role } from "@/shared/constants";
import type { UserDto } from "@/shared/types";
import { forbidden, unauthorized } from "../http/errors";
import { authService } from "../services/authService";
import { readSessionCookie } from "./cookie";

/** Re-reads the user on every request so deactivation takes effect immediately. */
export const getCurrentUser = cache(async (): Promise<UserDto | null> => {
  const token = await readSessionCookie();
  return token ? authService.resolveSession(token) : null;
});

export async function requireAuth(roles?: readonly Role[]) {
  const user = await getCurrentUser();
  if (!user) throw unauthorized();
  if (roles && !roles.includes(user.role)) throw forbidden();
  return user;
}

export async function requirePageUser(roles?: readonly Role[]) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (roles && !roles.includes(user.role)) redirect(HOME_BY_ROLE[user.role]);
  return user;
}
