import { AuditLog } from "./auditLog";
import { CalendarDay } from "./calendarDay";
import { CashMovement } from "./cashMovement";
import { Counter } from "./counter";
import { Customer } from "./customer";
import { CustomerLedger } from "./customerLedger";
import { Daybook } from "./daybook";
import { Expense } from "./expense";
import { ExpenseCategory } from "./expenseCategory";
import { IdempotencyKey } from "./idempotencyKey";
import { LoginAttempt } from "./loginAttempt";
import { Payment } from "./payment";
import { Product } from "./product";
import { Sale } from "./sale";
import { SaleReturn } from "./saleReturn";
import { StockMovement } from "./stockMovement";
import { SystemSettings } from "./systemSettings";
import { User } from "./user";

const MODELS = [
  AuditLog,
  CalendarDay,
  CashMovement,
  Counter,
  Customer,
  CustomerLedger,
  Daybook,
  Expense,
  ExpenseCategory,
  IdempotencyKey,
  LoginAttempt,
  Payment,
  Product,
  Sale,
  SaleReturn,
  StockMovement,
  SystemSettings,
  User,
];

/** Waits for every collection and index to exist. */
export const initModels = () => Promise.all(MODELS.map((m) => m.init()));
