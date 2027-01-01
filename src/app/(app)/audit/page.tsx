import { AuditView } from "@/client/features/audit/AuditView";
import { requirePageUser } from "@/server/auth/guard";

export default async function AuditPage() {
  await requirePageUser(["ADMIN"]);
  return <AuditView />;
}
