"use client";

import { useCallback, useMemo, useState, type ChangeEvent } from "react";
import { Button } from "@/client/components/ui/Button";
import { Card } from "@/client/components/ui/Card";
import { DataTable, type Column } from "@/client/components/ui/DataTable";
import { SelectField } from "@/client/components/ui/Field";
import { PageHeader } from "@/client/components/ui/PageHeader";
import { BsDateField } from "@/client/features/reports/BsDateField";
import { useAuditLogs } from "@/client/hooks/useAuditLogs";
import { useAllUsers } from "@/client/hooks/useUsers";
import { AUDIT_ENTITIES, auditLabel } from "@/shared/audit";
import { toBusinessDate } from "@/shared/date";
import { formatBsDateTime, monthRange, toBs } from "@/shared/nepaliDate";
import type { AuditLogDto } from "@/shared/types";
import { AuditDetailDialog } from "./AuditDetailDialog";

const COLUMNS: Column<AuditLogDto>[] = [
  {
    header: "Action",
    cell: (log) => (
      <>
        <p className="font-medium">{auditLabel(log.action)}</p>
        <p className="text-slate-500">{formatBsDateTime(log.createdAt)}</p>
      </>
    ),
  },
  { header: "By", cell: (log) => `${log.userName} (${log.role.toLowerCase()})` },
  { header: "Record", cell: (log) => auditLabel(log.entityType) },
  { header: "Reason", cell: (log) => log.reason ?? "" },
];

const ENTITY_OPTIONS = ["", ...AUDIT_ENTITIES];
const ENTITY_LABELS = {
  "": "All records",
  ...Object.fromEntries(AUDIT_ENTITIES.map((entity) => [entity, auditLabel(entity)])),
};

function initialFilters() {
  const today = toBusinessDate();
  return {
    startDate: monthRange(toBs(today)).start,
    endDate: today,
    entityType: "",
    userId: "",
    page: 1,
  };
}

export function AuditView() {
  const [filters, setFilters] = useState(initialFilters);
  const [selected, setSelected] = useState<AuditLogDto | null>(null);
  const currentYear = useMemo(() => toBs(toBusinessDate()).year, []);
  const users = useAllUsers().items;

  const params = useMemo(() => {
    const chosen = Object.entries(filters).filter(([, value]) => value !== "");
    return Object.fromEntries(chosen);
  }, [filters]);
  const list = useAuditLogs(params);

  const userOptions = useMemo(() => ["", ...(users ?? []).map((user) => user.id)], [users]);
  const userLabels = useMemo(
    () => ({
      "": "Everyone",
      ...Object.fromEntries((users ?? []).map((user) => [user.id, user.fullName])),
    }),
    [users],
  );

  // Any new filter starts again from the first page
  const update = useCallback(
    (changes: Partial<ReturnType<typeof initialFilters>>) =>
      setFilters((current) => ({ ...current, page: 1, ...changes })),
    [],
  );
  const setStart = useCallback((startDate: string) => update({ startDate }), [update]);
  const setEnd = useCallback((endDate: string) => update({ endDate }), [update]);
  const setChoice = useCallback(
    ({ target }: ChangeEvent<HTMLSelectElement>) => update({ [target.name]: target.value }),
    [update],
  );
  const setPage = useCallback((page: number) => update({ page }), [update]);
  const close = useCallback(() => setSelected(null), []);
  const renderActions = useCallback(
    (log: AuditLogDto) => (
      <Button variant="ghost" onClick={() => setSelected(log)}>
        Details
      </Button>
    ),
    [],
  );

  return (
    <>
      <PageHeader title="Audit log" description="Every change, who made it and when" />
      <Card className="grid gap-4 p-4 md:grid-cols-2">
        <BsDateField label="From" value={filters.startDate} currentYear={currentYear} onChange={setStart} />
        <BsDateField label="To" value={filters.endDate} currentYear={currentYear} onChange={setEnd} />
        <SelectField
          label="Record"
          name="entityType"
          value={filters.entityType}
          options={ENTITY_OPTIONS}
          optionLabels={ENTITY_LABELS}
          onChange={setChoice}
        />
        <SelectField
          label="User"
          name="userId"
          value={filters.userId}
          options={userOptions}
          optionLabels={userLabels}
          onChange={setChoice}
        />
      </Card>
      <DataTable
        columns={COLUMNS}
        actions={renderActions}
        list={list}
        emptyText="Nothing recorded for these filters."
        onPageChange={setPage}
      />
      {selected && <AuditDetailDialog log={selected} onClose={close} />}
    </>
  );
}
