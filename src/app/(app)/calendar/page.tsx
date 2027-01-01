import { CalendarView } from "@/client/features/calendar/CalendarView";
import { requirePageUser } from "@/server/auth/guard";
import { toBusinessDate } from "@/shared/date";

export default async function CalendarPage() {
  const { role } = await requirePageUser();
  return <CalendarView today={toBusinessDate()} canEdit={role === "ADMIN"} />;
}
