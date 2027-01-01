"use client";

import { memo, useCallback } from "react";
import { Button } from "@/client/components/ui/Button";
import { useSubmit } from "@/client/hooks/useSubmit";
import type { UpdateUserInput } from "@/shared/schemas/user";
import type { UserDto } from "@/shared/types";

interface Props {
  user: UserDto;
  isSelf: boolean;
  onEdit: (user: UserDto) => void;
  onUpdate: (id: string, input: UpdateUserInput) => Promise<void>;
}

export const UserActions = memo(function UserActions({ user, isSelf, onEdit, onUpdate }: Props) {
  const toggle = useCallback(
    () => onUpdate(user.id, { isActive: !user.isActive }),
    [user.id, user.isActive, onUpdate],
  );
  const { submit, isPending, error } = useSubmit(toggle);

  return (
    <>
      <Button variant="secondary" onClick={() => onEdit(user)}>
        Edit
      </Button>
      {!isSelf && (
        <Button variant="ghost" disabled={isPending} onClick={() => submit()}>
          {user.isActive ? "Deactivate" : "Activate"}
        </Button>
      )}
      {error && <span role="alert" className="text-red-700">{error}</span>}
    </>
  );
});
