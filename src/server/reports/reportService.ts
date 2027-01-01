import { findReport, type ReportData, type ReportSection, type ReportSlug } from "@/shared/reports";
import type { ReportQuery } from "@/shared/schemas/report";
import { notFound } from "../http/errors";
import { auditActivity } from "./builders/audit";
import { customerCredit, customerLedger, outstandingDues } from "./builders/customers";
import { cashReconciliation, daybookClosing } from "./builders/daybook";
import { dailyExpenses, expensesByCategory } from "./builders/expenses";
import { monthlyFinancial, paymentMethods, yearlyFinancial } from "./builders/financial";
import { dailySales, priceVariation, salesByCashier, salesByDay, salesByProduct } from "./builders/sales";
import { inventory, lowStock, stockMovements } from "./builders/stock";
import { resolvePeriod, type Period } from "./period";

const BUILDERS: Record<ReportSlug, (period: Period) => Promise<ReportSection[]>> = {
  "daily-sales": dailySales,
  "date-range-sales": salesByDay,
  "product-sales": salesByProduct,
  "cashier-sales": salesByCashier,
  "price-variation": priceVariation,
  "daily-expenses": dailyExpenses,
  "category-expenses": expensesByCategory,
  "monthly-financial": monthlyFinancial,
  "yearly-financial": yearlyFinancial,
  "payment-methods": paymentMethods,
  "customer-credit": customerCredit,
  "customer-ledger": customerLedger,
  "outstanding-dues": outstandingDues,
  inventory,
  "stock-movements": stockMovements,
  "low-stock": lowStock,
  "daybook-closing": daybookClosing,
  "cash-reconciliation": cashReconciliation,
  "audit-activity": auditActivity,
};

export const reportService = {
  async build(slug: string, query: ReportQuery): Promise<ReportData> {
    const report = findReport(slug);
    if (!report) throw notFound("Report");
    const period = resolvePeriod(report.period, query);
    return {
      title: report.title,
      period: period.label,
      sections: await BUILDERS[report.slug](period),
    };
  },
};
