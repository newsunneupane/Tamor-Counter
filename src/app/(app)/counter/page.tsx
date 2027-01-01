import { CounterView } from "@/client/features/counter/CounterView";
import { requirePageUser } from "@/server/auth/guard";

export default async function CounterPage() {
  await requirePageUser();
  return <CounterView />;
}
