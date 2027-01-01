import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Card } from "@/client/components/ui/Card";
import { PageHeader } from "@/client/components/ui/PageHeader";
import { REPORT_GROUPS, REPORTS } from "@/shared/reports";

export function ReportsIndex() {
  return (
    <>
      <PageHeader title="Reports" description="View on screen or download as PDF and Excel" />
      {REPORT_GROUPS.map((group) => (
        <section key={group} className="space-y-2">
          <h2 className="text-sm font-semibold text-slate-500">{group}</h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {REPORTS.filter((report) => report.group === group).map(({ slug, title, description }) => (
              <li key={slug}>
                <Link href={`/reports/${slug}`} className="block h-full">
                  <Card className="flex h-full items-center justify-between gap-3 p-4 hover:border-emerald-600">
                    <div>
                      <p className="font-medium">{title}</p>
                      <p className="text-sm text-slate-500">{description}</p>
                    </div>
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-slate-400" />
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
