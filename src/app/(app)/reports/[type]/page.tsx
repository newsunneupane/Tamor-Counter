import { notFound } from "next/navigation";
import { ReportView } from "@/client/features/reports/ReportView";
import { requirePageUser } from "@/server/auth/guard";
import { findReport } from "@/shared/reports";

export default async function ReportPage({ params }: { params: Promise<{ type: string }> }) {
  await requirePageUser(["ADMIN"]);
  const report = findReport((await params).type);
  if (!report) notFound();
  return <ReportView slug={report.slug} />;
}
