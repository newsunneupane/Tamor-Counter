"use client";

import { Button } from "@/client/components/ui/Button";
import { ErrorMessage } from "@/client/components/ui/ErrorMessage";

export default function AppError({ reset }: { reset: () => void }) {
  return (
    <div className="space-y-3">
      <ErrorMessage message="This page could not be loaded." />
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
