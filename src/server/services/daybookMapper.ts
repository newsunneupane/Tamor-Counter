import type { Balances, CashMovementType, DaybookStatus } from "@/shared/daybook";
import type { CashMovementDto, DaybookDto } from "@/shared/types";
import type { DaybookRecord } from "../db/models/daybook";
import type { CashMovementRow } from "../repositories/cashMovementRepository";
import { reversalState } from "./reversal";

export const toBalances = ({ cashPaisa, qrPaisa, bankPaisa, receivablesPaisa }: Balances) => ({
  cashPaisa,
  qrPaisa,
  bankPaisa,
  receivablesPaisa,
});

export function toDaybookDto(daybook: DaybookRecord): DaybookDto {
  const closing = daybook.closingSummary;
  return {
    id: daybook._id.toString(),
    businessDate: daybook.businessDate,
    status: daybook.status as DaybookStatus,
    isExceptionalHolidayOpen: daybook.isExceptionalHolidayOpen,
    opening: toBalances(daybook.openingBalances),
    closing: closing
      ? {
          expected: toBalances(closing.expected),
          actualCashCountedPaisa: closing.actualCashCountedPaisa,
          cashVariancePaisa: closing.cashVariancePaisa,
          varianceNotes: closing.varianceNotes ?? null,
        }
      : null,
  };
}

export function toCashMovementDto(row: CashMovementRow): CashMovementDto {
  return {
    id: row._id.toString(),
    movementType: row.movementType as CashMovementType,
    amountPaisa: row.amountPaisa,
    referenceNumber: row.referenceNumber || null,
    notes: row.notes,
    reversal: reversalState(row),
    recordedByName: row.recordedBy?.fullName ?? "Unknown user",
    createdAt: row.createdAt.toISOString(),
  };
}
