import { Prefetched } from "@/client/components/Prefetched";
import { DashboardView } from "@/client/features/dashboard/DashboardView";
import { requirePageUser } from "@/server/auth/guard";
import { prefetchProducts } from "@/server/cache/prefetch";

export default async function DashboardPage() {
  await requirePageUser(["ADMIN"]);
  const [all, low] = await Promise.all([prefetchProducts(), prefetchProducts(true)]);

  return (
    <Prefetched fallback={{ ...all, ...low }}>
      <DashboardView />
    </Prefetched>
  );
}
