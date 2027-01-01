import type { Unit } from "@/shared/quantity";
import type { CustomerStatus, LedgerType, SaleStatus } from "@/shared/sale";
import type { CustomerDto, LedgerEntryDto, SaleDto } from "@/shared/types";
import type { CustomerRecord } from "../db/models/customer";
import type { LedgerRecord } from "../db/models/customerLedger";
import type { SaleRecord } from "../db/models/sale";
import { reversalState } from "./reversal";

export function toSaleDto(sale: SaleRecord): SaleDto {
  const { cashPaisa, qrPaisa, bankPaisa, creditPaisa } = sale.paymentSummary!;
  return {
    id: sale._id.toString(),
    saleNumber: sale.saleNumber,
    daybookId: sale.daybookId.toString(),
    status: sale.status as SaleStatus,
    returnedAmountPaisa: sale.returnedAmountPaisa ?? 0,
    creditReturnedPaisa: sale.returnedCreditPaisa ?? 0,
    reversalReason: sale.reversalReason ?? null,
    businessDate: sale.businessDate,
    cashierName: sale.cashierNameSnapshot,
    customerName: sale.customerNameSnapshot ?? null,
    items: sale.items.map((item) => ({
      productId: item.productId.toString(),
      name: item.productNameSnapshot,
      unit: item.unitSnapshot as Unit,
      quantityMilli: item.quantityMilli,
      returnedQuantityMilli: item.returnedQuantityMilli ?? 0,
      actualSellingPricePaisa: item.actualSellingPricePaisa,
      lineSubtotalPaisa: item.lineSubtotalPaisa,
    })),
    subtotalPaisa: sale.subtotalPaisa,
    discountPaisa: sale.discountPaisa,
    totalAmountPaisa: sale.totalAmountPaisa,
    payments: { cashPaisa, qrPaisa, bankPaisa, creditPaisa },
    createdAt: sale.createdAt.toISOString(),
  };
}

export function toCustomerDto(customer: CustomerRecord): CustomerDto {
  return {
    id: customer._id.toString(),
    customerCode: customer.customerCode,
    name: customer.name,
    phone: customer.phone,
    address: customer.address ?? null,
    status: customer.status as CustomerStatus,
    outstandingBalancePaisa: customer.outstandingBalancePaisa,
    totalPurchasesPaisa: customer.totalPurchasesPaisa,
  };
}

export function toLedgerDto(entry: LedgerRecord): LedgerEntryDto {
  return {
    id: entry._id.toString(),
    businessDate: entry.businessDate,
    entryType: entry.entryType as LedgerType,
    debitPaisa: entry.debitPaisa,
    creditPaisa: entry.creditPaisa,
    balanceAfterPaisa: entry.balanceAfterPaisa,
    notes: entry.notes ?? "",
    reversal: reversalState(entry),
    createdAt: entry.createdAt.toISOString(),
  };
}
