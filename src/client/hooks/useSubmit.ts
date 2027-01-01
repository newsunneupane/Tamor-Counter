"use client";

import { useCallback, useRef, useState } from "react";

/** Tracks pending and error state, and ignores repeat submits while one is running. */
export function useSubmit<Args extends unknown[]>(action: (...args: Args) => Promise<void>) {
  const inFlight = useRef(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(
    async (...args: Args) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setIsPending(true);
      setError(null);
      try {
        await action(...args);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Something went wrong");
      } finally {
        inFlight.current = false;
        setIsPending(false);
      }
    },
    [action],
  );

  return { submit, isPending, error };
}
