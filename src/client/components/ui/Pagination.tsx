import { ChevronLeft, ChevronRight } from "lucide-react";
import { memo } from "react";
import type { PageMeta } from "@/shared/types";
import { Button } from "./Button";

export const Pagination = memo(function Pagination({
  meta,
  onPageChange,
}: {
  meta: PageMeta;
  onPageChange: (page: number) => void;
}) {
  const pageCount = Math.ceil(meta.total / meta.limit);
  if (pageCount <= 1) return null;

  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3 text-sm">
      <span className="text-slate-500">
        Page {meta.page} of {pageCount} · {meta.total} total
      </span>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          aria-label="Previous page"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <Button
          variant="secondary"
          aria-label="Next page"
          disabled={meta.page >= pageCount}
          onClick={() => onPageChange(meta.page + 1)}
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </nav>
  );
});
