"use client";

import { useCallback } from "react";
import useSWR from "swr";
import { http, type ApiResult } from "@/client/api/httpClient";
import { API, listKey } from "@/shared/api";
import type { SaveDayInput } from "@/shared/schemas/calendar";
import type { CalendarMonthDto } from "@/shared/types";
import { useRevalidate } from "./useList";

export function useCalendar(month: string) {
  const { data, error, isLoading } = useSWR<ApiResult<CalendarMonthDto>>(
    listKey(API.calendar, { month }),
  );
  return { calendar: data?.data, error: error as Error | undefined, isLoading };
}

export function useCalendarMutations() {
  // The active daybook reports whether today is a holiday
  const revalidate = useRevalidate(API.calendar, API.daybooks);

  const saveDay = useCallback(
    async (input: SaveDayInput) => {
      await http.post(API.calendar, input);
      await revalidate();
    },
    [revalidate],
  );
  const removeDay = useCallback(
    async (id: string) => {
      await http.delete(`${API.calendar}/${id}`);
      await revalidate();
    },
    [revalidate],
  );
  const saveWeeklyHolidays = useCallback(
    async (weeklyHolidays: number[]) => {
      await http.patch(API.settings, { weeklyHolidays });
      await revalidate();
    },
    [revalidate],
  );

  return { saveDay, removeDay, saveWeeklyHolidays };
}
