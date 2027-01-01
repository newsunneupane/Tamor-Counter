"use client";

import { useCallback, useState } from "react";
import useSWR from "swr";
import { http, type ApiResult } from "@/client/api/httpClient";
import { API } from "@/shared/api";
import type { CreateSaleInput, ReturnSaleInput } from "@/shared/schemas/sale";
import type { SaleDto, SaleReturnsDto } from "@/shared/types";
import { useList, useRevalidate } from "./useList";

export const useSales = (search: string, page: number) =>
  useList<SaleDto>(API.sales, { search, page });

export function useSaleReturns(saleId: string) {
  const { data, error } = useSWR<ApiResult<SaleReturnsDto>>(`${API.sales}/${saleId}/returns`);
  return { data: data?.data, error: error as Error | undefined };
}

export function useCompleteSale() {
  const revalidate = useRevalidate(API.sales, API.products, API.customers, API.daybooks, API.movements);

  return useCallback(
    async (input: CreateSaleInput, idempotencyKey: string) => {
      try {
        const { data } = await http.post<SaleDto>(API.sales, input, idempotencyKey);
        return data;
      } finally {
        // Also after a failure: stock or the daybook may have changed under us
        void revalidate();
      }
    },
    [revalidate],
  );
}

/** One key per mounted form, so retrying a submit can never refund twice. */
export function useSaleCorrections() {
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const revalidate = useRevalidate(API.sales, API.products, API.customers, API.daybooks, API.movements);

  const reverseSale = useCallback(
    async (id: string, reason: string) => {
      await http.post(`${API.sales}/${id}/reverse`, { reason }, idempotencyKey);
      await revalidate();
    },
    [idempotencyKey, revalidate],
  );
  const returnSale = useCallback(
    async (id: string, input: ReturnSaleInput) => {
      await http.post(`${API.sales}/${id}/return`, input, idempotencyKey);
      await revalidate();
    },
    [idempotencyKey, revalidate],
  );

  return { reverseSale, returnSale };
}
