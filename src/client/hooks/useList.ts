"use client";

import { useCallback } from "react";
import useSWR, { useSWRConfig } from "swr";
import type { ApiResult } from "@/client/api/httpClient";
import { listKey, type ListParams } from "@/shared/api";

export function useList<T>(url: string, params: ListParams) {
  const { data, error, isLoading } = useSWR<ApiResult<T[]>>(listKey(url, params));
  return {
    items: data?.data,
    meta: data?.meta,
    error: error as Error | undefined,
    // Prefetched rows can be shown while SWR revalidates them
    isLoading: isLoading && !data,
  };
}

/** Refetches every cached page and search under the given endpoints. */
export function useRevalidate(...urls: string[]) {
  const { mutate } = useSWRConfig();
  const joined = urls.join(" ");

  return useCallback(
    () =>
      mutate(
        (key) => typeof key === "string" && joined.split(" ").some((url) => key.startsWith(url)),
      ),
    [mutate, joined],
  );
}
