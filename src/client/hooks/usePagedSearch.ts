"use client";

import { useCallback, useState, type ChangeEvent } from "react";
import { useDebouncedValue } from "./useDebouncedValue";

export function usePagedSearch() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search.trim());

  const onSearchChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setSearch(event.target.value);
    setPage(1);
  }, []);

  return { search, debouncedSearch, page, setPage, onSearchChange };
}
