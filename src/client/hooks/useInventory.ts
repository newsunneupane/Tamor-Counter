"use client";

import { useCallback, useState } from "react";
import { http } from "@/client/api/httpClient";
import { API } from "@/shared/api";
import type { CreateMovementInput } from "@/shared/schemas/inventory";
import type { CreateProductInput, UpdateProductInput } from "@/shared/schemas/product";
import type { ProductDto, StockMovementDto } from "@/shared/types";
import { useList, useRevalidate } from "./useList";


export const useProducts = (search: string, page: number, lowStock = false) =>
  useList<ProductDto>(API.products, { search, page, lowStock });

export const useStockMovements = (page: number) =>
  useList<StockMovementDto>(API.movements, { page });

/** One key per open form, so retrying a submit can never record it twice. */
export function useInventoryMutations() {
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const revalidate = useRevalidate(API.products, API.movements);

  const createProduct = useCallback(
    async (input: CreateProductInput) => {
      await http.post(API.products, input, idempotencyKey);
      await revalidate();
    },
    [idempotencyKey, revalidate],
  );

  const updateProduct = useCallback(
    async (id: string, input: UpdateProductInput) => {
      await http.patch(`${API.products}/${id}`, input);
      await revalidate();
    },
    [revalidate],
  );

  const recordMovement = useCallback(
    async (input: CreateMovementInput) => {
      await http.post(API.movements, input, idempotencyKey);
      await revalidate();
    },
    [idempotencyKey, revalidate],
  );

  return { createProduct, updateProduct, recordMovement };
}
