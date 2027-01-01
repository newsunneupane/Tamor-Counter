import { Prefetched } from "@/client/components/Prefetched";
import { ProductsView } from "@/client/features/products/ProductsView";
import { requirePageUser } from "@/server/auth/guard";
import { prefetchProducts } from "@/server/cache/prefetch";

export default async function ProductsPage() {
  await requirePageUser(["ADMIN"]);

  return (
    <Prefetched fallback={await prefetchProducts()}>
      <ProductsView />
    </Prefetched>
  );
}
