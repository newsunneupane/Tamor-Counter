import { DaybookView } from "@/client/features/daybook/DaybookView";
import { requirePageUser } from "@/server/auth/guard";

export default async function DaybookPage() {
  await requirePageUser(["ADMIN"]);
  return <DaybookView />;
}
