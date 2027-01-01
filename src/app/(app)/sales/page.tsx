import { SalesView } from "@/client/features/sales/SalesView";
import { requirePageUser } from "@/server/auth/guard";

export default async function SalesPage() {
  const { role } = await requirePageUser();
  return <SalesView isAdmin={role === "ADMIN"} />;
}
