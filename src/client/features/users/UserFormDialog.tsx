"use client";

import { memo, useCallback } from "react";
import { CheckboxField, SelectField, TextField } from "@/client/components/ui/Field";
import { FormDialog } from "@/client/components/ui/FormDialog";
import { useUserMutations } from "@/client/hooks/useUsers";
import { ROLES } from "@/shared/constants";
import type { CreateUserInput } from "@/shared/schemas/user";
import type { UserDto } from "@/shared/types";
import { formatLimit, readUserForm } from "./userForm";

interface Props {
  user: UserDto | null;
  isSelf: boolean;
  onClose: () => void;
}

export const UserFormDialog = memo(function UserFormDialog({ user, isSelf, onClose }: Props) {
  const { createUser, updateUser } = useUserMutations();

  const save = useCallback(
    async (form: FormData) => {
      const input = readUserForm(form, user);
      await (user ? updateUser(user.id, input) : createUser(input as CreateUserInput));
    },
    [user, createUser, updateUser],
  );

  return (
    <FormDialog title={user ? `Edit ${user.username}` : "New user"} onSave={save} onClose={onClose}>
      <TextField label="Full name" name="fullName" defaultValue={user?.fullName} required />
      {!user && <TextField label="Username" name="username" autoComplete="off" required />}
      <TextField label="Email (optional)" name="email" type="email" defaultValue={user?.email ?? ""} />
      <TextField
        label={user ? "New password (leave blank to keep)" : "Password"}
        name="password"
        type="password"
        autoComplete="new-password"
        required={!user}
      />
      {isSelf && (
        <p className="text-sm text-slate-500 sm:col-span-2">Changing your own password signs you out.</p>
      )}
      <SelectField
        label="Role"
        name="role"
        options={ROLES}
        defaultValue={user?.role ?? "CASHIER"}
        disabled={isSelf}
      />
      <CheckboxField
        label="Can record expenses"
        name="canRecordExpenses"
        defaultChecked={user?.permissions.canRecordExpenses ?? true}
      />
      <CheckboxField
        label="Can record bank/QR expenses"
        name="canRecordBankExpenses"
        defaultChecked={user?.permissions.canRecordBankExpenses ?? false}
      />
      <TextField
        label="Expense limit in NPR (blank for none)"
        name="expenseLimit"
        inputMode="decimal"
        defaultValue={formatLimit(user?.permissions.maxExpenseLimitPaisa)}
      />
    </FormDialog>
  );
});
