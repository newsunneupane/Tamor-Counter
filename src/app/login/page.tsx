import { Store } from "lucide-react";
import { redirect } from "next/navigation";
import { Card } from "@/client/components/ui/Card";
import { LoginForm } from "@/client/features/auth/LoginForm";
import { getCurrentUser } from "@/server/auth/guard";
import { APP_NAME, HOME_BY_ROLE } from "@/shared/constants";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(HOME_BY_ROLE[user.role]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-linear-to-b from-emerald-50 to-slate-50 p-4">
      <Card className="w-full max-w-sm space-y-6 p-6 sm:p-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="rounded-xl bg-emerald-700 p-3 text-white">
            <Store aria-hidden className="size-6" />
          </span>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{APP_NAME}</h1>
            <p className="text-sm text-slate-500">Sign in to continue</p>
          </div>
        </div>
        <LoginForm />
      </Card>
    </main>
  );
}
