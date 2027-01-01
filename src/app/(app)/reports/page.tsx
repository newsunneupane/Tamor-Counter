import { ReportsIndex } from "@/client/features/reports/ReportsIndex";
import { requirePageUser } from "@/server/auth/guard";

export default async function ReportsPage() {
  await requirePageUser(["ADMIN"]);
  return <ReportsIndex />;
}
