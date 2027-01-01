import { formatQuantity } from "@/shared/quantity";
import { SALE_STATUS_LABELS, type SaleStatus } from "@/shared/sale";
import { reportRepository } from "../../repositories/reportRepository";
import type { Period } from "../period";
import { col, groupBy, section, sumBy } from "../section";

export async function dailySales(period: Period) {
  const [sales, returns] = await Promise.all([
    reportRepository.sales(period),
    reportRepository.returns(period),
  ]);

  return [
    section(
      [
        col.text("number", "Sale"),
        col.datetime("time", "Time"),
        col.text("cashier", "Cashier"),
        col.text("customer", "Customer"),
        col.text("items", "Items"),
        col.money("subtotal", "Subtotal"),
        col.money("discount", "Discount"),
        col.money("total", "Total"),
        col.money("cash", "Cash"),
        col.money("qr", "QR"),
        col.money("bank", "Bank"),
        col.money("credit", "Credit"),
        col.text("status", "Status"),
      ],
      sales.map((sale) => ({
        number: sale.saleNumber,
        time: sale.createdAt.toISOString(),
        cashier: sale.cashierNameSnapshot,
        customer: sale.customerNameSnapshot ?? "Walk-in",
        items: sale.items
          .map((i) => `${i.productNameSnapshot} x ${formatQuantity(i.quantityMilli)}`)
          .join(", "),
        subtotal: sale.subtotalPaisa,
        discount: sale.discountPaisa,
        total: sale.totalAmountPaisa,
        cash: sale.paymentSummary?.cashPaisa ?? 0,
        qr: sale.paymentSummary?.qrPaisa ?? 0,
        bank: sale.paymentSummary?.bankPaisa ?? 0,
        credit: sale.paymentSummary?.creditPaisa ?? 0,
        status: SALE_STATUS_LABELS[sale.status as SaleStatus],
      })),
      "Sales",
    ),
    section(
      [
        col.text("number", "Return"),
        col.date("date", "Date"),
        col.text("sale", "Sale"),
        col.text("reason", "Reason"),
        col.money("amount", "Returned"),
      ],
      returns.map((item) => ({
        number: item.returnNumber,
        date: item.businessDate,
        sale: item.saleNumber,
        reason: item.reason,
        amount: item.refundAmountPaisa,
      })),
      "Returns",
    ),
  ];
}

export async function salesByDay(period: Period) {
  const [sales, returns] = await Promise.all([
    reportRepository.salesByDay(period),
    reportRepository.returns(period),
  ]);
  const salesByDate = new Map(sales.map((row) => [row._id, row]));
  const returnsByDate = groupBy(returns, (item) => item.businessDate);
  // A day can have returns without any sale
  const days = [...new Set([...salesByDate.keys(), ...returnsByDate.keys()])].sort();

  return [
    section(
      [
        col.date("date", "Date"),
        col.count("count", "Sales"),
        col.money("gross", "Gross"),
        col.money("discount", "Discount"),
        col.money("returns", "Returns"),
        col.money("net", "Net sales"),
        col.money("cash", "Cash"),
        col.money("qr", "QR"),
        col.money("bank", "Bank"),
        col.money("credit", "Credit"),
      ],
      days.map((date) => {
        const day = salesByDate.get(date);
        const returned = sumBy(returnsByDate.get(date) ?? [], (item) => item.refundAmountPaisa);
        return {
          date,
          count: day?.count ?? 0,
          gross: day?.gross ?? 0,
          discount: day?.discount ?? 0,
          returns: returned,
          net: (day?.total ?? 0) - returned,
          cash: day?.cash ?? 0,
          qr: day?.qr ?? 0,
          bank: day?.bank ?? 0,
          credit: day?.credit ?? 0,
        };
      }),
    ),
  ];
}

export async function salesByProduct(period: Period) {
  const [sold, returned] = await Promise.all([
    reportRepository.salesByProduct(period),
    reportRepository.returnsByProduct(period),
  ]);
  const returnsById = new Map(returned.map((row) => [String(row._id), row]));
  const soldIds = new Set(sold.map((row) => String(row._id)));

  const rows = sold.map((row) => {
    const back = returnsById.get(String(row._id));
    return {
      product: row.name,
      sku: row.sku ?? "",
      unit: row.unit,
      quantity: row.quantity,
      returnedQuantity: back?.quantity ?? 0,
      min: row.min,
      average: Math.round((row.revenue * 1000) / row.quantity),
      max: row.max,
      revenue: row.revenue,
      returned: back?.value ?? 0,
      net: row.revenue - (back?.value ?? 0),
    };
  });
  // Returned in this period but sold before it
  for (const row of returned.filter((item) => !soldIds.has(String(item._id)))) {
    rows.push({
      product: row.name,
      sku: "",
      unit: "",
      quantity: 0,
      returnedQuantity: row.quantity,
      min: 0,
      average: 0,
      max: 0,
      revenue: 0,
      returned: row.value,
      net: -row.value,
    });
  }

  return [
    section(
      [
        col.text("product", "Product"),
        col.text("sku", "SKU"),
        col.text("unit", "Unit"),
        col.quantity("quantity", "Sold"),
        col.quantity("returnedQuantity", "Returned qty"),
        col.amount("min", "Min price"),
        col.amount("average", "Avg price"),
        col.amount("max", "Max price"),
        col.money("revenue", "Sales before discount"),
        col.money("returned", "Returns"),
        col.money("net", "Net"),
      ],
      rows,
    ),
  ];
}

export async function salesByCashier(period: Period) {
  const rows = await reportRepository.salesByCashier(period);
  return [
    section(
      [
        col.text("cashier", "Cashier"),
        col.count("count", "Sales"),
        col.money("total", "Total sales"),
        col.money("cash", "Cash"),
        col.money("qr", "QR"),
        col.money("bank", "Bank"),
        col.money("credit", "Credit"),
      ],
      rows.map((row) => ({
        cashier: row.name,
        count: row.count,
        total: row.total,
        cash: row.cash,
        qr: row.qr,
        bank: row.bank,
        credit: row.credit,
      })),
    ),
  ];
}

export async function priceVariation(period: Period) {
  const rows = await reportRepository.priceVariations(period);
  return [
    section(
      [
        col.date("date", "Date"),
        col.text("sale", "Sale"),
        col.text("cashier", "Cashier"),
        col.text("product", "Product"),
        col.amount("standard", "Default price"),
        col.amount("actual", "Sold at"),
        col.amount("difference", "Difference"),
        col.quantity("quantity", "Quantity"),
      ],
      rows.map(({ businessDate, saleNumber, cashierNameSnapshot, items }) => ({
        date: businessDate,
        sale: saleNumber,
        cashier: cashierNameSnapshot,
        product: items.productNameSnapshot,
        standard: items.defaultPriceSnapshotPaisa!,
        actual: items.actualSellingPricePaisa,
        difference: items.actualSellingPricePaisa - items.defaultPriceSnapshotPaisa!,
        quantity: items.quantityMilli,
      })),
    ),
  ];
}
