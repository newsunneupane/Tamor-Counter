"use client";

import { useCallback, useState } from "react";
import useSWR from "swr";
import { http, type ApiResult } from "@/client/api/httpClient";
import { API } from "@/shared/api";
import type {
  CloseDaybookInput,
  CreateCashMovementInput,
  OpenDaybookInput,
} from "@/shared/schemas/daybook";
import type { ActiveDaybookDto, CashMovementDto, DaybookDto } from "@/shared/types";
import { useList, useRevalidate } from "./useList";

const ACTIVE_URL = `${API.daybooks}/active`;

export function useActiveDaybook() {
  // Polled so cashiers notice when an admin opens or closes the day
  const { data, error } = useSWR<ApiResult<ActiveDaybookDto>>(ACTIVE_URL, {
    refreshInterval: 60_000,
  });
  return { active: data?.data, error: error as Error | undefined };
}

/** Id of the daybook that is accepting transactions, if any. */
export function useOpenDaybookId() {
  const { active } = useActiveDaybook();
  return active?.daybook?.status === "OPEN" ? active.daybook.id : null;
}

export const useDaybooks = (page: number) => useList<DaybookDto>(API.daybooks, { page });

export const useCashMovements = (daybookId: string, page: number) =>
  useList<CashMovementDto>(API.cashMovements, { daybookId, page });

/** One key per mounted form, so retrying a submit can never record it twice. */
export function useDaybookMutations() {
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const revalidate = useRevalidate(API.daybooks, API.cashMovements);

  // Refetch even after a failure: it usually means the screen is out of date
  const run = useCallback(
    async (request: () => Promise<unknown>) => {
      try {
        await request();
      } finally {
        await revalidate();
      }
    },
    [revalidate],
  );

  const openDaybook = useCallback(
    (input: OpenDaybookInput) => run(() => http.post(`${API.daybooks}/open`, input)),
    [run],
  );
  const startClosing = useCallback(
    (id: string) => run(() => http.post(`${API.daybooks}/${id}/closing`)),
    [run],
  );
  const cancelClosing = useCallback(
    (id: string) => run(() => http.delete(`${API.daybooks}/${id}/closing`)),
    [run],
  );
  const closeDaybook = useCallback(
    (id: string, input: CloseDaybookInput) =>
      run(() => http.post(`${API.daybooks}/${id}/close`, input, idempotencyKey)),
    [run, idempotencyKey],
  );
  const reopenDaybook = useCallback(
    (id: string, reason: string) =>
      run(() => http.post(`${API.daybooks}/${id}/reopen`, { reason })),
    [run],
  );
  const recordCashMovement = useCallback(
    (input: CreateCashMovementInput) =>
      run(() => http.post(API.cashMovements, input, idempotencyKey)),
    [run, idempotencyKey],
  );

  return {
    openDaybook,
    startClosing,
    cancelClosing,
    closeDaybook,
    reopenDaybook,
    recordCashMovement,
  };
}
