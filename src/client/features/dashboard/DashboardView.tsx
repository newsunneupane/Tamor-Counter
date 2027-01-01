"use client";

import { Package, Receipt, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { memo, type ReactNode } from "react";
import { Card } from "@/client/components/ui/Card";
import { ErrorMessage } from "@/client/components/ui/ErrorMessage";
import { PageHeader } from "@/client/components/ui/PageHeader";
import { StockBadge } from "@/client/features/products/StockBadge";
import { useActiveDaybook } from "@/client/hooks/useDaybook";
import { useProducts } from "@/client/hooks/useInventory";
import { formatMoney } from "@/shared/money";

const StatCard = memo(function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value?: number | string;
  icon: ReactNode;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between text-sm text-slate-500">
        {label}
        {icon}
      </div>
      <p className="mt-2 text-2xl font-semibold break-words tabular-nums">{value ?? "-"}</p>
    </Card>
  );
});

const PRODUCTS_ICON = <Package aria-hidden className="size-4" />;
const SALES_ICON = <Receipt aria-hidden className="size-4" />;
const LOW_ICON = <TriangleAlert aria-hidden className="size-4 text-amber-600" />;

export function DashboardView() {
  const all = useProducts("", 1);
  const low = useProducts("", 1, true);
  const activity = useActiveDaybook().active?.activity;

  return (
    <>
      <PageHeader title="Dashboard" />
      <div className="grid grid-cols-2 gap-3 md:max-w-xl">
        <StatCard
          label="Today's sales"
          value={activity ? formatMoney(activity.salesTotalPaisa) : undefined}
          icon={SALES_ICON}
        />
        <StatCard label="Bills today" value={activity?.salesCount} icon={SALES_ICON} />
        <StatCard
          label="Today's expenses"
          value={activity ? formatMoney(activity.expensesPaisa) : undefined}
          icon={SALES_ICON}
        />
        <StatCard label="Products" value={all.meta?.total} icon={PRODUCTS_ICON} />
        <StatCard label="Low stock" value={low.meta?.total} icon={LOW_ICON} />
      </div>
      <Card className="md:max-w-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="font-semibold">Needs restocking</h2>
          <Link href="/products" className="text-sm font-medium text-emerald-700">
            View products
          </Link>
        </div>
        <ErrorMessage message={low.error?.message} />
        {low.items?.length === 0 && (
          <p className="p-4 text-sm text-slate-500">Everything is above its low-stock level.</p>
        )}
        <ul className="divide-y divide-slate-100 text-sm">
          {low.items?.map((product) => (
            <li key={product.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="min-w-0 truncate">{product.name}</span>
              <StockBadge product={product} />
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
