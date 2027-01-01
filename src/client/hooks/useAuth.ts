"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { useSWRConfig } from "swr";
import { http } from "@/client/api/httpClient";
import { HOME_BY_ROLE } from "@/shared/constants";
import type { LoginInput } from "@/shared/schemas/auth";
import type { UserDto } from "@/shared/types";

export function useAuth() {
  const router = useRouter();
  const { mutate } = useSWRConfig();

  // Cached data must never carry over from one account to another
  const clearCache = useCallback(
    () => mutate(() => true, undefined, { revalidate: false }),
    [mutate],
  );

  const login = useCallback(
    async (input: LoginInput) => {
      const { data } = await http.post<UserDto>("/api/auth/login", input);
      await clearCache();
      router.replace(HOME_BY_ROLE[data.role]);
    },
    [router, clearCache],
  );

  const logout = useCallback(async () => {
    await http.post("/api/auth/logout");
    await clearCache();
    router.replace("/login");
  }, [router, clearCache]);

  return { login, logout };
}
