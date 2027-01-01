"use client";

import { useCallback, useState } from "react";
import { http } from "@/client/api/httpClient";
import { API } from "@/shared/api";
import type {
  CreateCustomerInput,
  RepaymentInput,
  UpdateCustomerInput,
} from "@/shared/schemas/customer";
import type { CustomerDto, LedgerEntryDto } from "@/shared/types";
import { useList, useRevalidate } from "./useList";

export const useCustomers = (search: string, page: number, dues = false) =>
  useList<CustomerDto>(API.customers, { search, page, dues });

export const useLedger = (customerId: string, page: number) =>
  useList<LedgerEntryDto>(`${API.customers}/${customerId}/ledger`, { page });

/** One key per mounted form, so retrying a submit can never record it twice. */
export function useCustomerMutations() {
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const revalidate = useRevalidate(API.customers, API.daybooks);

  const createCustomer = useCallback(
    async (input: CreateCustomerInput) => {
      await http.post(API.customers, input, idempotencyKey);
      await revalidate();
    },
    [idempotencyKey, revalidate],
  );
  const updateCustomer = useCallback(
    async (id: string, input: UpdateCustomerInput) => {
      await http.patch(`${API.customers}/${id}`, input);
      await revalidate();
    },
    [revalidate],
  );
  const repay = useCallback(
    async (id: string, input: RepaymentInput) => {
      await http.post(`${API.customers}/${id}/repayments`, input, idempotencyKey);
      await revalidate();
    },
    [idempotencyKey, revalidate],
  );

  return { createCustomer, updateCustomer, repay };
}
