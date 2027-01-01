import { Prefetched } from "@/client/components/Prefetched";
import { UsersView } from "@/client/features/users/UsersView";
import { requirePageUser } from "@/server/auth/guard";
import { prefetchUsers } from "@/server/cache/prefetch";

export default async function UsersPage() {
  const user = await requirePageUser(["ADMIN"]);

  return (
    <Prefetched fallback={await prefetchUsers()}>
      <UsersView currentUserId={user.id} />
    </Prefetched>
  );
}
