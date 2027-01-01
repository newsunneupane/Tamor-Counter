"use client";

import { useCallback } from "react";
import { http } from "@/client/api/httpClient";
import { API } from "@/shared/api";
import type { CreateUserInput, UpdateUserInput } from "@/shared/schemas/user";
import type { UserDto } from "@/shared/types";
import { useList, useRevalidate } from "./useList";


export const useUsers = (search: string, page: number) =>
  useList<UserDto>(API.users, { search, page });

/** Everyone at once, for filter lists. */
export const useAllUsers = () => useList<UserDto>(API.users, { limit: 100 });

export function useUserMutations() {
  const revalidate = useRevalidate(API.users);

  const createUser = useCallback(
    async (input: CreateUserInput) => {
      await http.post(API.users, input);
      await revalidate();
    },
    [revalidate],
  );

  const updateUser = useCallback(
    async (id: string, input: UpdateUserInput) => {
      await http.patch(`${API.users}/${id}`, input);
      await revalidate();
    },
    [revalidate],
  );

  return { createUser, updateUser };
}
