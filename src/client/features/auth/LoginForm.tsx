"use client";

import { useCallback, type FormEvent } from "react";
import { Button } from "@/client/components/ui/Button";
import { ErrorMessage } from "@/client/components/ui/ErrorMessage";
import { TextField } from "@/client/components/ui/Field";
import { useAuth } from "@/client/hooks/useAuth";
import { useSubmit } from "@/client/hooks/useSubmit";

export function LoginForm() {
  const { login } = useAuth();
  const { submit, isPending, error } = useSubmit(login);

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      submit({
        username: String(form.get("username")),
        password: String(form.get("password")),
      });
    },
    [submit],
  );

  return (
    <form method="post" onSubmit={handleSubmit} className="space-y-4">
      <TextField label="Username" name="username" autoComplete="username" required autoFocus />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      <ErrorMessage message={error} />
      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}
