import { requireAuth } from "@/server/auth/guard";
import { apiHandler, ok, parseQuery } from "@/server/http/apiHandler";
import { reportService } from "@/server/reports/reportService";
import type { ExportFormat } from "@/shared/reports";
import { reportQuerySchema } from "@/shared/schemas/report";

// Loaded only when exporting, so viewing a report starts faster
const EXPORTERS: Record<ExportFormat, { type: string; load: () => Promise<Exporter> }> = {
  pdf: {
    type: "application/pdf",
    load: async () => (await import("@/server/reports/export/pdf")).toPdf,
  },
  xlsx: {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    load: async () => (await import("@/server/reports/export/excel")).toExcel,
  },
};

type Exporter = typeof import("@/server/reports/export/pdf").toPdf;

export const GET = apiHandler<{ params: Promise<{ type: string }> }>(async (request, { params }) => {
  await requireAuth(["ADMIN"]);
  const slug = (await params).type;
  const query = parseQuery(request, reportQuerySchema);
  const report = await reportService.build(slug, query);
  if (query.format === "json") return ok(report);

  const { type, load } = EXPORTERS[query.format];
  const file = await (await load())(report);
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="${slug}.${query.format}"`,
      "Cache-Control": "no-store",
    },
  });
});
