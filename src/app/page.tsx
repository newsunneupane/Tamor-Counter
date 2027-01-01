import { redirect } from "next/navigation";
import { requirePageUser } from "@/server/auth/guard";
import { HOME_BY_ROLE } from "@/shared/constants";

export default async function HomePage() {
  const user = await requirePageUser();
  redirect(HOME_BY_ROLE[user.role]);
}
