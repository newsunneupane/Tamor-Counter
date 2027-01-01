import { auditLabel, changedFields } from "@/shared/audit";
import { reportRepository } from "../../repositories/reportRepository";
import type { Period } from "../period";
import { col, section } from "../section";

const MAX_CHANGES = 4;

/** The first few changes, e.g. "Status: COMPLETED > REVERSED". */
function describeChanges(before: unknown, after: unknown) {
  if (!before) return after ? "Created" : "";
  return changedFields(before, after)
    .slice(0, MAX_CHANGES)
    .map((change) => `${change.field}: ${change.before || "-"} > ${change.after || "-"}`)
    .join("; ");
}

export async function auditActivity(period: Period) {
  const logs = await reportRepository.auditLogs(period);
  return [
    section(
      [
        col.datetime("time", "Time"),
        col.text("user", "User"),
        col.text("role", "Role"),
        col.text("action", "Action"),
        col.text("entity", "Record"),
        col.text("changes", "Changes"),
        col.text("reason", "Reason"),
      ],
      logs.map((log) => ({
        time: log.createdAt.toISOString(),
        user: log.user ?? "Unknown user",
        role: log.userRole === "ADMIN" ? "Admin" : "Cashier",
        action: auditLabel(log.action),
        entity: `${log.entityType} ${String(log.entityId).slice(-6)}`,
        changes: describeChanges(log.previousValues, log.newValues),
        reason: log.reason ?? "",
      })),
    ),
  ];
}
