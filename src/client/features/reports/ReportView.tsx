"use client";

import { ArrowLeft, FileDown, FileSpreadsheet } from "lucide-react";
import Link from "next/link";
import { Button } from "@/client/components/ui/Button";
import { ErrorMessage } from "@/client/components/ui/ErrorMessage";
import { PageHeader } from "@/client/components/ui/PageHeader";
import { useReport, useReportExport } from "@/client/hooks/useReport";
import { AMOUNT_NOTE, findReport, type ReportSlug } from "@/shared/reports";
import { ReportFilterBar } from "./ReportFilterBar";
import { ReportTable } from "./ReportTable";
import { useReportFilters } from "./useReportFilters";

export function ReportView({ slug }: { slug: ReportSlug }) {
  const { title, description, period } = findReport(slug)!;
  const { filters, params, update } = useReportFilters(period);
  const { report, error, isLoading } = useReport(slug, params);
  const { submit: download, isPending, error: exportError } = useReportExport(slug, params);
  const canExport = Boolean(report) && !error && !isPending;

  return (
    <>
      <Link href="/reports" className="inline-flex min-h-11 items-center gap-1 text-sm text-slate-500 md:min-h-0">
        <ArrowLeft aria-hidden className="size-4" />
        All reports
      </Link>
      <PageHeader
        title={title}
        description={description}
        action={
          <div className="flex gap-2">
            <Button variant="secondary" disabled={!canExport} onClick={() => download("pdf")}>
              <FileDown aria-hidden className="size-4" />
              PDF
            </Button>
            <Button variant="secondary" disabled={!canExport} onClick={() => download("xlsx")}>
              <FileSpreadsheet aria-hidden className="size-4" />
              Excel
            </Button>
          </div>
        }
      />
      <ReportFilterBar period={period} filters={filters} onChange={update} />
      <ErrorMessage message={error?.message ?? exportError} />
      {!params && <p className="text-sm text-slate-500">Choose a customer to see the ledger.</p>}
      {isLoading && <p className="text-sm text-slate-500">Loading...</p>}
      {report && !error && (
        <>
          <p className="text-sm text-slate-500">
            {report.period} · {AMOUNT_NOTE}
          </p>
          {report.sections.map((section, index) => (
            <ReportTable key={`${slug}-${index}`} section={section} />
          ))}
        </>
      )}
    </>
  );
}
