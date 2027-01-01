"use client";

import { Plus } from "lucide-react";
import { useCallback, useState } from "react";
import { Badge } from "@/client/components/ui/Badge";
import { Button } from "@/client/components/ui/Button";
import { DataTable, type Column } from "@/client/components/ui/DataTable";
import { SearchField } from "@/client/components/ui/Field";
import { PageHeader } from "@/client/components/ui/PageHeader";
import { usePagedSearch } from "@/client/hooks/usePagedSearch";
import { useUserMutations, useUsers } from "@/client/hooks/useUsers";
import type { UserDto } from "@/shared/types";
import { UserActions } from "./UserActions";
import { UserFormDialog } from "./UserFormDialog";

const COLUMNS: Column<UserDto>[] = [
  {
    header: "Name",
    cell: (user) => (
      <>
        <p className="font-medium">{user.fullName}</p>
        <p className="text-slate-500">@{user.username}</p>
      </>
    ),
  },
  {
    header: "Role",
    cell: (user) => <Badge>{user.role === "ADMIN" ? "Admin" : "Cashier"}</Badge>,
  },
  {
    header: "Status",
    cell: (user) => (
      <Badge tone={user.isActive ? "success" : "danger"}>
        {user.isActive ? "Active" : "Inactive"}
      </Badge>
    ),
  },
];

export function UsersView({ currentUserId }: { currentUserId: string }) {
  const { search, debouncedSearch, page, setPage, onSearchChange } = usePagedSearch();
  // undefined: dialog closed, null: creating
  const [editing, setEditing] = useState<UserDto | null | undefined>(undefined);
  const list = useUsers(debouncedSearch, page);
  const { updateUser } = useUserMutations();

  const closeDialog = useCallback(() => setEditing(undefined), []);
  const renderActions = useCallback(
    (user: UserDto) => (
      <UserActions
        user={user}
        isSelf={user.id === currentUserId}
        onEdit={setEditing}
        onUpdate={updateUser}
      />
    ),
    [currentUserId, updateUser],
  );

  return (
    <>
      <PageHeader
        title="Users"
        description="Admins and cashiers who can sign in"
        action={
          <Button onClick={() => setEditing(null)}>
            <Plus aria-hidden className="size-4" />
            New user
          </Button>
        }
      />
      <SearchField label="Search users" value={search} onChange={onSearchChange} />
      <DataTable
        columns={COLUMNS}
        actions={renderActions}
        list={list}
        emptyText="No users found."
        onPageChange={setPage}
      />
      {editing !== undefined && (
        <UserFormDialog user={editing} isSelf={editing?.id === currentUserId} onClose={closeDialog} />
      )}
    </>
  );
}
