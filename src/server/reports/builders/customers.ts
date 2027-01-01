import { CUSTOMER_STATUSES, LEDGER_LABELS, type LedgerType } from "@/shared/sale";
import { notFound } from "../../http/errors";
import { reportRepository } from "../../repositories/reportRepository";
import type { Period } from "../period";
import { col, groupBy, section, sumBy } from "../section";

const STATUS_LABELS: Record<(typeof CUSTOMER_STATUSES)[number], string> = {
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  BLOCKED: "Blocked",
};

export async function customerCredit(period: Period) {
  const [earlier, during, customers] = await Promise.all([
    reportRepository.ledgerTotals({ businessDate: { $lt: period.start } }),
    reportRepository.ledgerTotals({ businessDate: { $gte: period.start, $lte: period.end } }),
    reportRepository.customers({}),
  ]);
  const before = groupBy(earlier, (row) => String(row._id.customerId));
  const within = groupBy(during, (row) => String(row._id.customerId));

  const rows = customers.map((customer) => {
    const id = customer._id.toString();
    const entries = within.get(id) ?? [];
    const changeOf = (...types: LedgerType[]) =>
      sumBy(entries, (row) => (types.includes(row._id.entryType as LedgerType) ? row.change : 0));

    const opening = sumBy(before.get(id) ?? [], (row) => row.change) + changeOf("OPENING_BALANCE");
    // A reversed sale cancels the credit it gave on the same day
    const credit = changeOf("CREDIT_SALE", "REVERSAL");
    // Subtracting from zero avoids printing "-0.00"
    const repaid = 0 - changeOf("REPAYMENT", "REPAYMENT_REVERSAL");
    const other = changeOf("RETURN_CREDIT", "RETURN_REVERSAL", "ADJUSTMENT");
    return {
      customer: customer.name,
      phone: customer.phone,
      opening,
      credit,
      repaid,
      other,
      closing: opening + credit - repaid + other,
    };
  });

  return [
    section(
      [
        col.text("customer", "Customer"),
        col.text("phone", "Phone"),
        col.money("opening", "Opening due"),
        col.money("credit", "Credit sales"),
        col.money("repaid", "Repaid"),
        col.money("other", "Returns and adjustments"),
        col.money("closing", "Closing due"),
      ],
      rows.filter((row) => row.opening || row.credit || row.repaid || row.other),
    ),
  ];
}

export async function customerLedger(period: Period) {
  const customer = await reportRepository.customer(period.customerId);
  if (!customer) throw notFound("Customer");
  const entries = await reportRepository.ledger(period.customerId, period);

  return [
    section(
      [
        col.date("date", "Date"),
        col.text("type", "Entry"),
        col.text("notes", "Notes"),
        col.money("debit", "Due added"),
        col.money("credit", "Due reduced"),
        col.amount("balance", "Balance"),
      ],
      entries.map((entry) => ({
        date: entry.businessDate,
        type: LEDGER_LABELS[entry.entryType as LedgerType],
        notes: entry.notes ?? "",
        debit: entry.debitPaisa,
        credit: entry.creditPaisa,
        balance: entry.balanceAfterPaisa,
      })),
      `${customer.name} (${customer.phone})`,
    ),
  ];
}

export async function outstandingDues() {
  const [customers, payments] = await Promise.all([
    reportRepository.customers({ outstandingBalancePaisa: { $gt: 0 } }),
    reportRepository.lastPayments(),
  ]);
  const lastPaid = new Map(payments.map((row) => [String(row._id), row.date]));

  return [
    section(
      [
        col.text("customer", "Customer"),
        col.text("phone", "Phone"),
        col.text("status", "Status"),
        col.date("lastPaid", "Last payment"),
        col.money("due", "Due"),
      ],
      customers
        .sort((a, b) => b.outstandingBalancePaisa - a.outstandingBalancePaisa)
        .map((customer) => ({
          customer: customer.name,
          phone: customer.phone,
          status: STATUS_LABELS[customer.status as keyof typeof STATUS_LABELS],
          lastPaid: lastPaid.get(customer._id.toString()) ?? null,
          due: customer.outstandingBalancePaisa,
        })),
    ),
  ];
}
