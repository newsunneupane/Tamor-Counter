"use client";

import { memo, useMemo } from "react";
import { Dialog } from "@/client/components/ui/Dialog";
import { auditLabel, changedFields } from "@/shared/audit";
import { formatBsDateTime } from "@/shared/nepaliDate";
import type { AuditLogDto } from "@/shared/types";

export const AuditDetailDialog = memo(function AuditDetailDialog({
  log,
  onClose,
}: {
  log: AuditLogDto;
  onClose: () => void;
}) {
  const changes = useMemo(
    () => changedFields(log.previousValues, log.newValues),
    [log.previousValues, log.newValues],
  );

  return (
    <Dialog title={auditLabel(log.action)} onClose={onClose}>
      <div className="space-y-4 p-5 text-sm">
        <p className="text-slate-500">
          {log.userName} · {formatBsDateTime(log.createdAt)}
          {log.ipAddress && ` · from ${log.ipAddress}`}
        </p>
        {log.reason && <p>Reason: {log.reason}</p>}
        {changes.length === 0 ? (
          <p className="text-slate-500">No field changes were recorded.</p>
        ) : (
          <dl className="divide-y divide-slate-100">
            {changes.map(({ field, before, after }) => (
              <div key={field} className="grid grid-cols-[2fr_3fr] gap-3 py-2">
                <dt className="text-slate-500">{field}</dt>
                <dd className="min-w-0 break-words">
                  {before && <span className="mr-2 text-slate-400 line-through">{before}</span>}
                  {after || "empty"}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </Dialog>
  );
});
