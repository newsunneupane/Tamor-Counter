import { Types } from "mongoose";
import type { Role } from "@/shared/constants";
import { formatMoney } from "@/shared/money";
import type { PageInput } from "@/shared/schemas/common";
import type {
  CreateCustomerInput,
  ListCustomersInput,
  RepaymentInput,
  UpdateCustomerInput,
} from "@/shared/schemas/customer";
import { CustomerLedger, type LedgerRecord } from "../db/models/customerLedger";
import { Payment, type PaymentRecord } from "../db/models/payment";
import { withTransaction } from "../db/transaction";
import { AppError, notFound } from "../http/errors";
import { auditRepository, type Actor } from "../repositories/auditRepository";
import { counterRepository } from "../repositories/counterRepository";
import { customerRepository } from "../repositories/customerRepository";
import { ledgerRepository } from "../repositories/ledgerRepository";
import { paymentRepository } from "../repositories/paymentRepository";
import { toSetUnset } from "../repositories/query";
import { assertAccountsCovered, lockOpenDaybook } from "./daybookLedger";
import { runIdempotent, type IdempotentRequest } from "./idempotency";
import { claimReversal } from "./reversal";
import { toCustomerDto, toLedgerDto } from "./saleMapper";

const ENTITY = "Customer";

export const customerService = {
  async list(query: ListCustomersInput, role: Role) {
    const { items, total } = await customerRepository.list({
      ...query,
      activeOnly: role !== "ADMIN",
    });
    return { customers: items.map(toCustomerDto), meta: { page: query.page, limit: query.limit, total } };
  },

  async ledger(customerId: string, query: PageInput) {
    const { items, total } = await ledgerRepository.list(customerId, query);
    return { entries: items.map(toLedgerDto), meta: { ...query, total } };
  },

  async create(input: CreateCustomerInput, actor: Actor, request: Omit<IdempotentRequest, "payload">) {
    const { address, openingBalancePaisa, ...fields } = input;

    return runIdempotent({ ...request, payload: input }, actor, async (session) => {
      // Dues brought in count towards today's receivables, so a daybook must be open
      const daybook = openingBalancePaisa > 0 ? await lockOpenDaybook(session) : null;
      const record = await customerRepository.create(
        {
          ...fields,
          ...(address && { address }),
          customerCode: `CUST-${await counterRepository.next("CUSTOMER", session)}`,
          openingBalancePaisa,
          outstandingBalancePaisa: openingBalancePaisa,
          createdBy: actor.id,
        },
        session,
      );
      if (daybook) {
        await ledgerRepository.create(
          {
            customerId: record._id,
            daybookId: daybook._id,
            businessDate: daybook.businessDate,
            entryType: "OPENING_BALANCE",
            debitPaisa: openingBalancePaisa,
            balanceAfterPaisa: openingBalancePaisa,
            referenceType: "MANUAL",
            recordedBy: actor.id,
          },
          session,
        );
      }
      const customer = toCustomerDto(record);
      await auditRepository.record(
        actor,
        { action: "CUSTOMER_CREATED", entityType: ENTITY, entityId: customer.id, newValues: customer },
        session,
      );
      return customer;
    });
  },

  async update(id: string, input: UpdateCustomerInput, actor: Actor) {
    return withTransaction(async (session) => {
      const before = await customerRepository.findById(id, session);
      if (!before) throw notFound(ENTITY);
      const after = await customerRepository.update({ _id: id }, toSetUnset(input), session);
      const customer = toCustomerDto(after!);
      await auditRepository.record(
        actor,
        {
          action: "CUSTOMER_UPDATED",
          entityType: ENTITY,
          entityId: id,
          previousValues: toCustomerDto(before),
          newValues: customer,
        },
        session,
      );
      return customer;
    });
  },

  async repay(
    id: string,
    input: RepaymentInput,
    actor: Actor,
    request: Omit<IdempotentRequest, "payload">,
  ) {
    return runIdempotent({ ...request, payload: input }, actor, async (session) => {
      const daybook = await lockOpenDaybook(session);
      const { amountPaisa, method, referenceNumber, notes } = input;

      const record = await customerRepository.update(
        { _id: id, outstandingBalancePaisa: { $gte: amountPaisa } },
        { $inc: { outstandingBalancePaisa: -amountPaisa, totalPaidPaisa: amountPaisa } },
        session,
      );
      if (!record) {
        const current = await customerRepository.findById(id, session);
        if (!current) throw notFound(ENTITY);
        throw new AppError(
          400,
          "OVERPAYMENT",
          `${current.name} owes only ${formatMoney(current.outstandingBalancePaisa)}`,
        );
      }

      const ledgerReference = new Types.ObjectId();
      const common = { daybookId: daybook._id, businessDate: daybook.businessDate, customerId: id };
      await paymentRepository.createMany(
        [
          {
            ...common,
            _id: ledgerReference,
            sourceType: "CUSTOMER_REPAYMENT",
            direction: "INFLOW",
            method,
            amountPaisa,
            referenceNumber,
            recordedBy: actor.id,
          },
        ],
        session,
      );
      await ledgerRepository.create(
        {
          ...common,
          entryType: "REPAYMENT",
          creditPaisa: amountPaisa,
          balanceAfterPaisa: record.outstandingBalancePaisa,
          referenceType: "PAYMENT",
          referenceId: ledgerReference,
          notes: notes || referenceNumber,
          recordedBy: actor.id,
        },
        session,
      );
      await auditRepository.record(
        actor,
        { action: "REPAYMENT_RECORDED", entityType: ENTITY, entityId: id, newValues: input },
        session,
      );
      return toCustomerDto(record);
    });
  },

  /** Takes a repayment back: the money leaves today's daybook and the due returns. */
  async reverseRepayment(
    entryId: string,
    reason: string,
    actor: Actor,
    request: Omit<IdempotentRequest, "payload">,
  ) {
    return runIdempotent({ ...request, payload: { reason } }, actor, async (session) => {
      const daybook = await lockOpenDaybook(session);
      const { original, reversalId } = await claimReversal<LedgerRecord>(
        CustomerLedger,
        entryId,
        "Repayment",
        session,
      );
      if (original.entryType !== "REPAYMENT") {
        throw new AppError(409, "LEDGER_STATE", "Only a repayment can be reversed here");
      }
      const { original: payment, reversalId: paymentReversalId } = await claimReversal<PaymentRecord>(
        Payment,
        String(original.referenceId),
        "Payment",
        session,
      );

      const amount = original.creditPaisa;
      const customer = await customerRepository.update(
        { _id: original.customerId },
        { $inc: { outstandingBalancePaisa: amount, totalPaidPaisa: -amount } },
        session,
      );
      if (!customer) throw notFound(ENTITY);

      const common = {
        daybookId: daybook._id,
        businessDate: daybook.businessDate,
        customerId: original.customerId,
        recordedBy: actor.id,
      };
      await paymentRepository.createMany(
        [
          {
            ...common,
            _id: paymentReversalId,
            reversalOfId: payment._id,
            sourceType: payment.sourceType,
            direction: payment.direction,
            method: payment.method,
            amountPaisa: -amount,
          },
        ],
        session,
      );
      await ledgerRepository.create(
        {
          ...common,
          _id: reversalId,
          reversalOfId: original._id,
          entryType: "REPAYMENT_REVERSAL",
          debitPaisa: amount,
          balanceAfterPaisa: customer.outstandingBalancePaisa,
          referenceType: "PAYMENT",
          referenceId: paymentReversalId,
          notes: reason,
        },
        session,
      );
      await assertAccountsCovered(daybook, session);
      await auditRepository.record(
        actor,
        {
          action: "REPAYMENT_REVERSED",
          entityType: ENTITY,
          entityId: original.customerId.toString(),
          newValues: { amountPaisa: -amount, method: payment.method },
          reason,
        },
        session,
      );
      return toCustomerDto(customer);
    });
  },
};
