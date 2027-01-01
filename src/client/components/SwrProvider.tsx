"use client";

import type { ReactNode } from "react";
import { SWRConfig, type SWRConfiguration } from "swr";
import { ApiError, http } from "@/client/api/httpClient";

const config: SWRConfiguration = {
  fetcher: http.get,
  dedupingInterval: 5000,
  focusThrottleInterval: 30_000,
  keepPreviousData: true,
  shouldRetryOnError: (error) => !(error instanceof ApiError && error.status < 500),
};

export function SwrProvider({ children }: { children: ReactNode }) {
  return <SWRConfig value={config}>{children}</SWRConfig>;
}
