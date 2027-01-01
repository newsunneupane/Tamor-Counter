import type { DayType } from "./calendar";
import type { Role } from "./constants";
import type { Balances, CashMovementType, DaybookStatus } from "./daybook";
import type { MovementType } from "./inventory";
import type { CustomerStatus, LedgerType, PaymentMethod, SaleStatus } from "./sale";
import type { Unit } from "./quantity";

/** REVERSED has been undone; REVERSAL is the entry that undid it. */
export type ReversalState = "REVERSED" | "REVERSAL" | null;

export interface UserPermissions {
  canRecordExpenses: boolean;
  maxExpenseLimitPaisa: number | null;
  canRecordBankExpenses: boolean;
}

export interface UserDto {
  id: string;
  fullName: string;
  username: string;
  email: string | null;
  role: Role;
  permissions: UserPermissions;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
}

export type ApiResponse<T> =
  | { success: true; data: T; meta?: PageMeta }
  | { success: false; error: { code: string; message: string; details?: Record<string, string> } };

export interface ProductDto {
  id: string;
  name: string;
  sku: string | null;
  category: string;
  description: string | null;
  unit: Unit;
  currentStockMilli: number;
  minStockAlertMilli: number;
  defaultSellingPricePaisa: number | null;
  isActive: boolean;
}

export interface StockMovementDto {
  id: string;
  productName: string;
  unit: Unit;
  movementType: MovementType;
  quantityChangeMilli: number;
  previousStockMilli: number;
  newStockMilli: number;
  reason: string;
  performedByName: string;
  reversal: ReversalState;
  /** Entries typed in by hand; sales and returns are undone from the sale */
  canReverse: boolean;
  createdAt: string;
}

export interface DaybookClosingDto {
  expected: Balances;
  actualCashCountedPaisa: number;
  cashVariancePaisa: number;
  varianceNotes: string | null;
}

export interface DaybookDto {
  id: string;
  businessDate: string;
  status: DaybookStatus;
  isExceptionalHolidayOpen: boolean;
  opening: Balances;
  closing: DaybookClosingDto | null;
}

export interface ActiveDaybookDto {
  today: string;
  isTodayHoliday: boolean;
  needsOpeningBalances: boolean;
  daybook: Pick<DaybookDto, "id" | "businessDate" | "status"> | null;
  /** Admins only */
  activity: DaybookActivity | null;
  /** Admins only */
  balances: Balances | null;
}

export interface CashMovementDto {
  id: string;
  movementType: CashMovementType;
  amountPaisa: number;
  referenceNumber: string | null;
  notes: string;
  recordedByName: string;
  reversal: ReversalState;
  createdAt: string;
}

export interface CalendarDayDto {
  id: string;
  date: string;
  dayType: DayType;
  title: string;
}

export interface CalendarMonthDto {
  weeklyHolidays: number[];
  days: CalendarDayDto[];
}

export interface DaybookActivity {
  salesCount: number;
  salesTotalPaisa: number;
  creditSalesPaisa: number;
  repaymentsPaisa: number;
  returnsPaisa: number;
  expensesPaisa: number;
}

export interface SaleItemDto {
  productId: string;
  name: string;
  unit: Unit;
  quantityMilli: number;
  returnedQuantityMilli: number;
  actualSellingPricePaisa: number;
  lineSubtotalPaisa: number;
}

export interface SaleDto {
  id: string;
  saleNumber: string;
  daybookId: string;
  status: SaleStatus;
  returnedAmountPaisa: number;
  /** The part of the returns that came off the customer's due */
  creditReturnedPaisa: number;
  reversalReason: string | null;
  businessDate: string;
  cashierName: string;
  customerName: string | null;
  items: SaleItemDto[];
  subtotalPaisa: number;
  discountPaisa: number;
  totalAmountPaisa: number;
  payments: { cashPaisa: number; qrPaisa: number; bankPaisa: number; creditPaisa: number };
  createdAt: string;
}

export interface CustomerDto {
  id: string;
  customerCode: string;
  name: string;
  phone: string;
  address: string | null;
  status: CustomerStatus;
  outstandingBalancePaisa: number;
  totalPurchasesPaisa: number;
}

export interface LedgerEntryDto {
  id: string;
  businessDate: string;
  entryType: LedgerType;
  debitPaisa: number;
  creditPaisa: number;
  balanceAfterPaisa: number;
  notes: string;
  reversal: ReversalState;
  createdAt: string;
}

export interface ExpenseCategoryDto {
  id: string;
  name: string;
  isActive: boolean;
}

export interface ExpenseDto {
  id: string;
  expenseNumber: string;
  daybookId: string;
  categoryName: string;
  description: string;
  amountPaisa: number;
  paymentMethod: PaymentMethod;
  reversal: ReversalState;
  recordedByName: string;
  createdAt: string;
}

/** What the signed-in user may record. */
export interface ExpensePolicyDto {
  allowed: boolean;
  methods: PaymentMethod[];
  maxAmountPaisa: number | null;
  cashierExpensesEnabled: boolean;
}

export interface AuditLogDto {
  id: string;
  createdAt: string;
  userName: string;
  role: Role;
  action: string;
  entityType: string;
  reason: string | null;
  ipAddress: string | null;
  previousValues: unknown;
  newValues: unknown;
}

export interface SaleReturnDto {
  id: string;
  returnNumber: string;
  businessDate: string;
  summary: string;
  refundAmountPaisa: number;
  creditNotePaisa: number;
  reason: string;
  reversal: ReversalState;
}

export interface SaleReturnsDto {
  returns: SaleReturnDto[];
  customerDuePaisa: number;
}
