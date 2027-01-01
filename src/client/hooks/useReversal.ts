"use client";

import { useCallback, useState } from "react";
import { http } from "@/client/api/httpClient";
import { useRevalidate } from "./useList";

/** One key per mounted form, so retrying a submit can never reverse twice. */
export function useReversal(url: string, refresh: readonly string[]) {
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const revalidate = useRevalidate(...refresh);

  return useCallback(
    async (reason: string) => {
      await http.post(`${url}/reverse`, { reason }, idempotencyKey);
      await revalidate();
    },
    [url, idempotencyKey, revalidate],
  );
}
