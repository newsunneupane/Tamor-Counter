import type { ReactNode } from "react";
import { AppShell } from "@/client/features/layout/AppShell";
import { requirePageUser } from "@/server/auth/guard";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requirePageUser();

  return (
    <AppShell fullName={user.fullName} role={user.role}>
      {children}
    </AppShell>
  );
}
