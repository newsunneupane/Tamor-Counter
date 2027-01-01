"use client";

import { useCallback } from "react";
import useSWR from "swr";
import { http, type ApiResult } from "@/client/api/httpClient";
import { API, listKey, type ListParams } from "@/shared/api";
import type { ExportFormat, ReportData, ReportSlug } from "@/shared/reports";
import { useSubmit } from "./useSubmit";

const urlOf = (slug: ReportSlug) => `${API.reports}/${slug}`;

/** `params` is null until the report has everything it needs. */
export function useReport(slug: ReportSlug, params: ListParams | null) {
  const { data, error, isLoading } = useSWR<ApiResult<ReportData>>(
    params && listKey(urlOf(slug), params),
  );
  return {
    report: params ? data?.data : undefined,
    error: error as Error | undefined,
    isLoading,
  };
}

export function useReportExport(slug: ReportSlug, params: ListParams | null) {
  const download = useCallback(
    async (format: ExportFormat) => {
      if (!params) return;
      await http.download(listKey(urlOf(slug), { ...params, format }), `${slug}.${format}`);
    },
    [slug, params],
  );
  return useSubmit(download);
}
