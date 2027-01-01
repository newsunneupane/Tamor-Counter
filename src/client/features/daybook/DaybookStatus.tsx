"use client";

import { memo } from "react";
import { Badge, type Tone } from "@/client/components/ui/Badge";
import { useActiveDaybook } from "@/client/hooks/useDaybook";

/** Persistent reminder of which business date the counter is posting to. */
export const DaybookStatus = memo(function DaybookStatus() {
  const { active } = useActiveDaybook();
  if (!active) return null;

  const { daybook, today } = active;
  if (!daybook) return <Badge tone="danger">Daybook closed</Badge>;

  const isStale = daybook.businessDate < today;
  const tone: Tone = isStale || daybook.status === "CLOSING" ? "warning" : "success";
  return (
    <Badge tone={tone}>
      {daybook.businessDate} · {daybook.status === "OPEN" ? "Open" : "Closing"}
      {isStale && " · Previous day"}
    </Badge>
  );
});
