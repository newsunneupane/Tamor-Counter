import { requireAuth } from "@/server/auth/guard";
import { apiHandler, ok, parseQuery } from "@/server/http/apiHandler";
import { auditService } from "@/server/services/auditService";
import { listAuditSchema } from "@/shared/schemas/audit";

// Read only on purpose: the audit trail has no way to change it
export const GET = apiHandler(async (request) => {
  await requireAuth(["ADMIN"]);
  const { logs, meta } = await auditService.list(parseQuery(request, listAuditSchema));
  return ok(logs, { meta });
});
