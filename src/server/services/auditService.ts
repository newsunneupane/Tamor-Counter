import type { ListAuditInput } from "@/shared/schemas/audit";
import type { AuditLogDto } from "@/shared/types";
import { auditRepository, type AuditRow } from "../repositories/auditRepository";

const toDto = (log: AuditRow): AuditLogDto => ({
  id: log._id.toString(),
  createdAt: log.createdAt.toISOString(),
  userName: log.userId?.fullName ?? "Unknown user",
  role: log.userRole,
  action: log.action,
  entityType: log.entityType,
  reason: log.reason ?? null,
  ipAddress: log.ipAddress ?? null,
  previousValues: log.previousValues ?? null,
  newValues: log.newValues ?? null,
});

export const auditService = {
  async list(query: ListAuditInput) {
    const { items, total } = await auditRepository.list(query);
    return { logs: items.map(toDto), meta: { page: query.page, limit: query.limit, total } };
  },
};
