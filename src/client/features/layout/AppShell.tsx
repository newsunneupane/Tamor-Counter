"use client";

import { LogOut, Store } from "lucide-react";
import { usePathname } from "next/navigation";
import { memo, useMemo, type ReactNode } from "react";
import { Button } from "@/client/components/ui/Button";
import { DaybookStatus } from "@/client/features/daybook/DaybookStatus";
import { useAuth } from "@/client/hooks/useAuth";
import { useSubmit } from "@/client/hooks/useSubmit";
import { APP_NAME, type Role } from "@/shared/constants";
import { MobileTabs } from "./MobileTabs";
import { navigationFor } from "./navigation";
import { SidebarNav } from "./SidebarNav";

const Brand = memo(function Brand() {
  return (
    <span className="flex items-center gap-2 font-semibold tracking-tight whitespace-nowrap">
      <span className="rounded-lg bg-emerald-700 p-1.5 text-white">
        <Store aria-hidden className="size-4" />
      </span>
      {APP_NAME}
    </span>
  );
});

const SignOutButton = memo(function SignOutButton() {
  const { logout } = useAuth();
  const { submit, isPending, error } = useSubmit(logout);

  return (
    <Button variant="ghost" disabled={isPending} onClick={() => submit()} title={error ?? undefined}>
      <LogOut aria-hidden className="size-4" />
      <span className="sr-only sm:not-sr-only">{error ? "Retry sign out" : "Sign out"}</span>
    </Button>
  );
});

interface Props {
  fullName: string;
  role: Role;
  children: ReactNode;
}

/** Sidebar on desktop; top bar and bottom tabs on phones and tablets. */
export function AppShell({ fullName, role, children }: Props) {
  const pathname = usePathname();
  const entries = useMemo(() => navigationFor(role), [role]);

  return (
    <div className="lg:pl-60">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-slate-200 bg-white p-4 lg:flex">
        <div className="space-y-3 px-2 py-1">
          <Brand />
          <DaybookStatus />
        </div>
        <SidebarNav entries={entries} pathname={pathname} />
        <p className="truncate px-3 text-sm font-medium">{fullName}</p>
        <p className="px-3 pb-2 text-xs text-slate-500 capitalize">{role.toLowerCase()}</p>
        <SignOutButton />
      </aside>

      <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white/90 px-4 py-2 backdrop-blur lg:hidden">
        <Brand />
        <DaybookStatus />
        <SignOutButton />
      </header>

      <main className="mx-auto max-w-6xl space-y-4 p-4 pb-40 md:p-6 md:pb-40 lg:p-8">{children}</main>

      <MobileTabs entries={entries} pathname={pathname} />
    </div>
  );
}
