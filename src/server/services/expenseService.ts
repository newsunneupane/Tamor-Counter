import type { ClientSession } from "mongoose";
import type { Role } from "@/shared/constants";
import { formatMoney } from "@/shared/money";
import { PAYMENT_METHODS, type PaymentMethod } from "@/shared/sale";
import type { CreateExpenseInput, ListExpensesInput } from "@/shared/schemas/expense";
import type { ExpenseDto, ExpensePolicyDto } from "@/shared/types";
import { Expense, type ExpenseRecord } from "../db/models/expense";
import { AppError, forbidden } from "../http/errors";
import { auditRepository, type Actor } from "../repositories/auditRepository";
import { counterRepository } from "../repositories/counterRepository";
import { daybookRepository } from "../repositories/daybookRepository";
import { expenseCategoryRepository } from "../repositories/expenseCategoryRepository";
import { expenseRepository, type ExpenseScope } from "../repositories/expenseRepository";
import { settingsRepository } from "../repositories/settingsRepository";
import { userRepository } from "../repositories/userRepository";
import { assertAccountsCovered, lockOpenDaybook } from "./daybookLedger";
import { runIdempotent, type IdempotentRequest } from "./idempotency";
import { claimReversal, reversalState } from "./reversal";

type Request = Omit<IdempotentRequest, "payload">;

const toDto = (expense: ExpenseRecord): ExpenseDto => ({
  id: expense._id.toString(),
  expenseNumber: expense.expenseNumber,
  daybookId: expense.daybookId.toString(),
  categoryName: expense.categoryNameSnapshot,
  description: expense.description,
  amountPaisa: expense.amountPaisa,
  paymentMethod: expense.paymentMethod as PaymentMethod,
  reversal: reversalState(expense),
  recordedByName: expense.recordedByName,
  createdAt: expense.createdAt.toISOString(),
});

async function policyFor(userId: string, session?: ClientSession) {
  const { allowCashierExpenses } = await settingsRepository.get(session);
  const user = await userRepository.findById(userId, session);
  if (!user) throw forbidden();

  const isAdmin = user.role === "ADMIN";
  const { canRecordExpenses, canRecordBankExpenses, maxExpenseLimitPaisa } = user.permissions;
  const policy: ExpensePolicyDto = {
    allowed: isAdmin || (allowCashierExpenses && canRecordExpenses),
    methods: isAdmin || canRecordBankExpenses ? [...PAYMENT_METHODS] : ["CASH"],
    maxAmountPaisa: isAdmin ? null : (maxExpenseLimitPaisa ?? null),
    cashierExpensesEnabled: allowCashierExpenses,
  };
  return { user, policy };
}

function assertWithinPolicy(input: CreateExpenseInput, policy: ExpensePolicyDto) {
  if (!policy.allowed) throw forbidden("You are not allowed to record expenses");
  if (!policy.methods.includes(input.paymentMethod)) {
    throw forbidden("You can only record cash expenses");
  }
  if (policy.maxAmountPaisa !== null && input.amountPaisa > policy.maxAmountPaisa) {
    throw forbidden(`Your limit is ${formatMoney(policy.maxAmountPaisa)} per expense`);
  }
}

async function scopeFor(userId: string, role: Role): Promise<ExpenseScope | null | "NONE"> {
  if (role === "ADMIN") return null;
  const daybook = await daybookRepository.findActive();
  return daybook ? { recordedBy: userId, daybookId: daybook._id.toString() } : "NONE";
}

export const expenseService = {
  async policy(userId: string) {
    return (await policyFor(userId)).policy;
  },

  async list(query: ListExpensesInput, userId: string, role: Role) {
    const scope = await scopeFor(userId, role);
    const { items, total } =
      scope === "NONE" ? { items: [], total: 0 } : await expenseRepository.list(query, scope);
    return { expenses: items.map(toDto), meta: { page: query.page, limit: query.limit, total } };
  },

  async create(input: CreateExpenseInput, actor: Actor, request: Request) {
    return runIdempotent({ ...request, payload: input }, actor, async (session) => {
      const daybook = await lockOpenDaybook(session);
      const { user, policy } = await policyFor(actor.id, session);
      assertWithinPolicy(input, policy);

      const category = await expenseCategoryRepository.findById(input.categoryId, session);
      if (!category?.isActive) {
        throw new AppError(400, "VALIDATION_ERROR", "Choose an active category");
      }

      const day = daybook.businessDate.replaceAll("-", "");
      const expense = toDto(
        await expenseRepository.create(
          {
            ...input,
            expenseNumber: `EXP-${day}-${await counterRepository.next(`EXPENSE_${day}`, session)}`,
            daybookId: daybook._id,
            businessDate: daybook.businessDate,
            categoryNameSnapshot: category.name,
            recordedBy: actor.id,
            recordedByName: user.fullName,
          },
          session,
        ),
      );
      await assertAccountsCovered(daybook, session);
      await auditRepository.record(
        actor,
        { action: "EXPENSE_RECORDED", entityType: "Expense", entityId: expense.id, newValues: expense },
        session,
      );
      return expense;
    });
  },

  /** Any day's expense can be reversed; the money comes back in today's daybook. */
  async reverse(id: string, reason: string, actor: Actor, request: Request) {
    return runIdempotent({ ...request, payload: { reason } }, actor, async (session) => {
      const daybook = await lockOpenDaybook(session);
      const { original, reversalId } = await claimReversal<ExpenseRecord>(
        Expense,
        id,
        "Expense",
        session,
      );
      const { user } = await policyFor(actor.id, session);

      const day = daybook.businessDate.replaceAll("-", "");
      const reversal = toDto(
        await expenseRepository.create(
          {
            _id: reversalId,
            reversalOfId: original._id,
            expenseNumber: `EXP-${day}-${await counterRepository.next(`EXPENSE_${day}`, session)}`,
            daybookId: daybook._id,
            businessDate: daybook.businessDate,
            categoryId: original.categoryId,
            categoryNameSnapshot: original.categoryNameSnapshot,
            description: `Reversal of ${original.expenseNumber}: ${reason}`,
            amountPaisa: -original.amountPaisa,
            paymentMethod: original.paymentMethod,
            recordedBy: actor.id,
            recordedByName: user.fullName,
          },
          session,
        ),
      );
      await auditRepository.record(
        actor,
        {
          action: "EXPENSE_REVERSED",
          entityType: "Expense",
          entityId: id,
          previousValues: toDto(original),
          newValues: reversal,
          reason,
        },
        session,
      );
      return reversal;
    });
  },
};
