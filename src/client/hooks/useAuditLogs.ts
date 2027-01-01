"use client";

import { API, type ListParams } from "@/shared/api";
import type { AuditLogDto } from "@/shared/types";
import { useList } from "./useList";

export const useAuditLogs = (params: ListParams) => useList<AuditLogDto>(API.audit, params);
