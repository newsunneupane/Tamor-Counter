import { CustomersView } from "@/client/features/customers/CustomersView";
import { requirePageUser } from "@/server/auth/guard";

export default async function CustomersPage() {
  const { role } = await requirePageUser();
  return <CustomersView isAdmin={role === "ADMIN"} />;
}
