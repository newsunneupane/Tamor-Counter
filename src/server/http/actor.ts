import "server-only";
import type { Role } from "@/shared/constants";
import { requireAuth } from "../auth/guard";
import type { Actor } from "../repositories/auditRepository";
import { clientIp } from "./apiHandler";

export async function requireActor(request: Request, roles: readonly Role[]): Promise<Actor> {
  const { id, role } = await requireAuth(roles);
  return { id, role, ipAddress: clientIp(request) };
}
