"use client";

import { useCallback, useState } from "react";
import useSWR from "swr";
import { http, type ApiResult } from "@/client/api/httpClient";
import { API } from "@/shared/api";
import type { CreateExpenseInput, UpdateCategoryInput } from "@/shared/schemas/expense";
import type { ExpenseCategoryDto, ExpenseDto, ExpensePolicyDto } from "@/shared/types";
import { useList, useRevalidate } from "./useList";

export const useExpenses = (search: string, page: number) =>
  useList<ExpenseDto>(API.expenses, { search, page });

export function useExpensePolicy() {
  const { data } = useSWR<ApiResult<ExpensePolicyDto>>(`${API.expenses}/policy`);
  return data?.data;
}

export function useCategories() {
  const { data, error } = useSWR<ApiResult<ExpenseCategoryDto[]>>(API.categories);
  return { categories: data?.data, error: error as Error | undefined };
}

/** One key per mounted form, so retrying a submit can never record it twice. */
export function useExpenseMutations() {
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const revalidate = useRevalidate(API.expenses, API.daybooks);
  const revalidateCategories = useRevalidate(API.categories);

  const recordExpense = useCallback(
    async (input: CreateExpenseInput) => {
      await http.post(API.expenses, input, idempotencyKey);
      await revalidate();
    },
    [idempotencyKey, revalidate],
  );
  const createCategory = useCallback(
    async (name: string) => {
      await http.post(API.categories, { name });
      await revalidateCategories();
    },
    [revalidateCategories],
  );
  const updateCategory = useCallback(
    async (id: string, input: UpdateCategoryInput) => {
      await http.patch(`${API.categories}/${id}`, input);
      await revalidateCategories();
    },
    [revalidateCategories],
  );
  const setCashierExpenses = useCallback(
    async (allowCashierExpenses: boolean) => {
      await http.patch(API.settings, { allowCashierExpenses });
      await revalidate();
    },
    [revalidate],
  );

  return { recordExpense, createCategory, updateCategory, setCashierExpenses };
}
