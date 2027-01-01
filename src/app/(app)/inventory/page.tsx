import { Prefetched } from "@/client/components/Prefetched";
import { MovementsView } from "@/client/features/inventory/MovementsView";
import { requirePageUser } from "@/server/auth/guard";
import { prefetchMovements } from "@/server/cache/prefetch";

export default async function InventoryPage() {
  await requirePageUser(["ADMIN"]);

  return (
    <Prefetched fallback={await prefetchMovements()}>
      <MovementsView />
    </Prefetched>
  );
}
