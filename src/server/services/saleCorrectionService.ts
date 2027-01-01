import type { ClientSession } from "mongoose";
import { formatQuantity, isValidForUnit, wholeUnitMessage, type Unit } from "@/shared/quantity";
import { formatMoney } from "@/shared/money";
import {
  lineSubtotal,
  REFUND_KEYS,
  refundFor,
  requiredCreditNote,
  type PaymentMethod,
} from "@/shared/sale";
import type { ReturnSaleInput, ReverseSaleInput } from "@/shared/schemas/sale";
import type { SaleReturnsDto } from "@/shared/types";
import type { DaybookRecord } from "../db/models/daybook";
import type { SaleRecord } from "../db/models/sale";
import { SaleReturn, type SaleReturnRecord } from "../db/models/saleReturn";
import { AppError, notFound } from "../http/errors";
import { auditRepository, type Actor } from "../repositories/auditRepository";
import { counterRepository } from "../repositories/counterRepository";
import { customerRepository } from "../repositories/customerRepository";
import { ledgerRepository } from "../repositories/ledgerRepository";
import { paymentRepository } from "../repositories/paymentRepository";
import { productRepository } from "../repositories/productRepository";
import { saleRepository } from "../repositories/saleRepository";
import { saleReturnRepository } from "../repositories/saleReturnRepository";
import { assertAccountsCovered, lockOpenDaybook } from "./daybookLedger";
import { runIdempotent, type IdempotentRequest } from "./idempotency";
import { claimReversal, reversalState } from "./reversal";
import { toSaleDto } from "./saleMapper";
import { applyStockChange } from "./stockService";

type Request = Omit<IdempotentRequest, "payload">;

const rejected = (message: string) => new AppError(409, "SALE_STATE", message);

const REFUND_METHODS = { cashPaisa: "CASH", qrPaisa: "QR", bankPaisa: "BANK" } as const;

async function findSale(id: string, session: ClientSession) {
  const sale = await saleRepository.findById(id, session);
  if (!sale) throw notFound("Sale");
  if (sale.status === "REVERSED") throw rejected("This sale has already been reversed");
  return sale;
}

async function moveStock(
  sale: SaleRecord,
  lines: { line: number; changeMilli: number }[],
  movement: { movementType: "CUSTOMER_RETURN" | "REVERSAL"; reason: string },
  daybook: DaybookRecord,
  actor: Actor,
  session: ClientSession,
) {
  for (const { line, changeMilli } of lines) {
    const product = await productRepository.findById(sale.items[line].productId.toString(), session);
    if (!product) throw notFound("Product");
    await applyStockChange(
      {
        ...movement,
        product,
        changeMilli,
        referenceType: movement.movementType === "REVERSAL" ? "REVERSAL" : "RETURN",
        referenceId: sale._id.toString(),
        businessDate: daybook.businessDate,
      },
      actor,
      session,
    );
  }
}

/** Takes money and dues back off the customer's account, with a ledger entry for any due removed. */
async function adjustCustomer(
  sale: SaleRecord,
  change: { purchases: number; paid: number; due: number },
  entry: { entryType: "REVERSAL" | "RETURN_CREDIT" | "RETURN_REVERSAL"; notes: string },
  daybook: DaybookRecord,
  actor: Actor,
  session: ClientSession,
) {
  if (!sale.customerId) return;
  const customer = await customerRepository.update(
    { _id: sale.customerId, outstandingBalancePaisa: { $gte: change.due } },
    {
      $inc: {
        totalPurchasesPaisa: -change.purchases,
        totalPaidPaisa: -change.paid,
        outstandingBalancePaisa: -change.due,
      },
    },
    session,
  );
  if (!customer) {
    throw rejected(
      `The customer no longer owes ${formatMoney(change.due)}. Record a return with a cash or bank refund instead.`,
    );
  }
  if (change.due === 0) return;
  await ledgerRepository.create(
    {
      ...entry,
      customerId: sale.customerId,
      daybookId: daybook._id,
      businessDate: daybook.businessDate,
      // A negative change puts the due back on
      ...(change.due > 0 ? { creditPaisa: change.due } : { debitPaisa: -change.due }),
      balanceAfterPaisa: customer.outstandingBalancePaisa,
      referenceType: "SALE",
      referenceId: sale._id,
      recordedBy: actor.id,
    },
    session,
  );
}

function statusAfterReturns(
  items: readonly { quantityMilli: number; returnedQuantityMilli: number }[],
) {
  if (items.every((item) => item.returnedQuantityMilli === item.quantityMilli)) return "RETURNED";
  return items.some((item) => item.returnedQuantityMilli > 0) ? "PARTIALLY_RETURNED" : "COMPLETED";
}

const refundPayments = (refunds: Record<keyof typeof REFUND_METHODS, number>) =>
  (Object.entries(REFUND_METHODS) as [keyof typeof REFUND_METHODS, PaymentMethod][])
    .filter(([key]) => refunds[key] !== 0)
    .map(([key, method]) => ({
      method,
      amountPaisa: refunds[key],
      sourceType: "SALE_REFUND",
      direction: "OUTFLOW",
    }));

function checkReturnLines(sale: SaleRecord, items: ReturnSaleInput["items"]) {
  for (const { line, quantityMilli } of items) {
    const item = sale.items[line];
    if (!item) throw rejected("That line is not on the sale");
    const name = item.productNameSnapshot;
    const unit = item.unitSnapshot as Unit;
    if (!isValidForUnit(quantityMilli, unit)) throw rejected(`${name}: ${wholeUnitMessage(unit)}`);
    if (quantityMilli > item.quantityMilli - (item.returnedQuantityMilli ?? 0)) {
      throw rejected(`${name}: more than was left to return`);
    }
  }
}

export const saleCorrectionService = {
  /** Cancels a wrong sale outright, while the day it was made on is still open. */
  async reverse(id: string, input: ReverseSaleInput, actor: Actor, request: Request) {
    return runIdempotent({ ...request, payload: input }, actor, async (session) => {
      const daybook = await lockOpenDaybook(session);
      const sale = await findSale(id, session);
      if (!sale.daybookId.equals(daybook._id)) {
        throw rejected("Only a sale from the open day can be reversed. Record a return instead.");
      }
      if (sale.status !== "COMPLETED") throw rejected("A returned sale cannot be reversed");

      await moveStock(
        sale,
        sale.items.map((item, line) => ({ line, changeMilli: item.quantityMilli })),
        { movementType: "REVERSAL", reason: input.reason },
        daybook,
        actor,
        session,
      );
      await adjustCustomer(
        sale,
        {
          purchases: sale.totalAmountPaisa,
          paid: sale.paidAmountPaisa,
          due: sale.creditAmountPaisa,
        },
        { entryType: "REVERSAL", notes: `${sale.saleNumber} reversed` },
        daybook,
        actor,
        session,
      );
      await paymentRepository.reverseForSale(id, session);
      const updated = await saleRepository.update(
        id,
        {
          status: "REVERSED",
          reversalReason: input.reason,
          reversedBy: actor.id,
          reversedAt: new Date(),
        },
        session,
      );
      await assertAccountsCovered(daybook, session);

      const dto = toSaleDto(updated);
      await auditRepository.record(
        actor,
        {
          action: "SALE_REVERSED",
          entityType: "Sale",
          entityId: id,
          previousValues: toSaleDto(sale),
          newValues: dto,
          reason: input.reason,
        },
        session,
      );
      return dto;
    });
  },

  /** Takes goods back on any past sale. Everything posts to today's open daybook. */
  async returnItems(id: string, input: ReturnSaleInput, actor: Actor, request: Request) {
    return runIdempotent({ ...request, payload: input }, actor, async (session) => {
      const daybook = await lockOpenDaybook(session);
      const sale = await findSale(id, session);
      checkReturnLines(sale, input.items);

      const quantities = sale.items.map(
        (_, line) => input.items.find((item) => item.line === line)?.quantityMilli ?? 0,
      );
      const refundAmountPaisa = refundFor(toSaleDto(sale), quantities);
      const { refunds, reason } = input;
      if (REFUND_KEYS.reduce((sum, key) => sum + refunds[key], 0) !== refundAmountPaisa) {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          `The refund must add up to ${formatMoney(refundAmountPaisa)}`,
        );
      }
      if (refunds.creditNotePaisa > 0 && !sale.customerId) {
        throw new AppError(400, "VALIDATION_ERROR", "A walk-in sale has no due to reduce");
      }
      const customer =
        sale.customerId && (await customerRepository.findById(sale.customerId.toString(), session));
      const dueFirst = requiredCreditNote(
        refundAmountPaisa,
        toSaleDto(sale),
        customer ? customer.outstandingBalancePaisa : 0,
      );
      if (refunds.creditNotePaisa < dueFirst) {
        throw new AppError(
          400,
          "DUE_FIRST",
          `${formatMoney(dueFirst)} must come off the customer's due before any money is returned`,
        );
      }

      await moveStock(
        sale,
        input.items.map(({ line, quantityMilli }) => ({ line, changeMilli: quantityMilli })),
        { movementType: "CUSTOMER_RETURN", reason },
        daybook,
        actor,
        session,
      );
      await adjustCustomer(
        sale,
        {
          purchases: refundAmountPaisa,
          paid: refundAmountPaisa - refunds.creditNotePaisa,
          due: refunds.creditNotePaisa,
        },
        { entryType: "RETURN_CREDIT", notes: `Return on ${sale.saleNumber}` },
        daybook,
        actor,
        session,
      );

      const common = { daybookId: daybook._id, businessDate: daybook.businessDate };
      await paymentRepository.createMany(
        refundPayments(refunds).map((payment) => ({
          ...payment,
          ...common,
          saleId: sale._id,
          customerId: sale.customerId,
          recordedBy: actor.id,
        })),
        session,
      );

      const items = sale.items.map((item, line) => ({
        ...item,
        returnedQuantityMilli: (item.returnedQuantityMilli ?? 0) + quantities[line],
      }));
      const updated = await saleRepository.update(
        id,
        {
          items,
          returnedAmountPaisa: (sale.returnedAmountPaisa ?? 0) + refundAmountPaisa,
          returnedCreditPaisa: (sale.returnedCreditPaisa ?? 0) + refunds.creditNotePaisa,
          status: statusAfterReturns(items),
        },
        session,
      );

      const day = daybook.businessDate.replaceAll("-", "");
      await saleReturnRepository.create(
        {
          ...common,
          returnNumber: `RET-${day}-${await counterRepository.next(`RETURN_${day}`, session)}`,
          saleId: sale._id,
          items: input.items.map(({ line, quantityMilli }) => ({
            line,
            productId: sale.items[line].productId,
            productNameSnapshot: sale.items[line].productNameSnapshot,
            quantityMilli,
            valuePaisa: lineSubtotal(quantityMilli, sale.items[line].actualSellingPricePaisa),
          })),
          refundAmountPaisa,
          refunds,
          reason,
          recordedBy: actor.id,
        },
        session,
      );
      await assertAccountsCovered(daybook, session);

      const dto = toSaleDto(updated);
      await auditRepository.record(
        actor,
        {
          action: "SALE_RETURNED",
          entityType: "Sale",
          entityId: id,
          previousValues: toSaleDto(sale),
          newValues: { ...dto, refunds },
          reason,
        },
        session,
      );
      return dto;
    });
  },

  /** Cancels a return: goods go out again and any refund comes back into today's daybook. */
  async undoReturn(returnId: string, reason: string, actor: Actor, request: Request) {
    return runIdempotent({ ...request, payload: { reason } }, actor, async (session) => {
      const daybook = await lockOpenDaybook(session);
      const { original, reversalId } = await claimReversal<SaleReturnRecord>(
        SaleReturn,
        returnId,
        "Return",
        session,
      );
      const sale = await findSale(original.saleId.toString(), session);
      const lines = original.items.map((item) => ({
        line: item.line!,
        productId: item.productId,
        productNameSnapshot: item.productNameSnapshot,
        quantityMilli: item.quantityMilli!,
        valuePaisa: item.valuePaisa!,
      }));
      const refunds = original.refunds!;

      await moveStock(
        sale,
        lines.map(({ line, quantityMilli }) => ({ line, changeMilli: -quantityMilli })),
        { movementType: "REVERSAL", reason },
        daybook,
        actor,
        session,
      );
      await adjustCustomer(
        sale,
        {
          purchases: -original.refundAmountPaisa,
          paid: refunds.creditNotePaisa - original.refundAmountPaisa,
          due: -refunds.creditNotePaisa,
        },
        { entryType: "RETURN_REVERSAL", notes: `Return on ${sale.saleNumber} undone` },
        daybook,
        actor,
        session,
      );

      const common = { daybookId: daybook._id, businessDate: daybook.businessDate };
      const negated = {
        creditNotePaisa: -refunds.creditNotePaisa,
        cashPaisa: -refunds.cashPaisa,
        qrPaisa: -refunds.qrPaisa,
        bankPaisa: -refunds.bankPaisa,
      };
      await paymentRepository.createMany(
        refundPayments(negated).map((payment) => ({
          ...payment,
          ...common,
          saleId: sale._id,
          customerId: sale.customerId,
          recordedBy: actor.id,
        })),
        session,
      );

      const items = sale.items.map((item, index) => ({
        ...item,
        returnedQuantityMilli:
          (item.returnedQuantityMilli ?? 0) -
          (lines.find(({ line }) => line === index)?.quantityMilli ?? 0),
      }));
      const updated = await saleRepository.update(
        sale._id.toString(),
        {
          items,
          returnedAmountPaisa: (sale.returnedAmountPaisa ?? 0) - original.refundAmountPaisa,
          returnedCreditPaisa: (sale.returnedCreditPaisa ?? 0) - refunds.creditNotePaisa,
          status: statusAfterReturns(items),
        },
        session,
      );

      const day = daybook.businessDate.replaceAll("-", "");
      await saleReturnRepository.create(
        {
          ...common,
          _id: reversalId,
          reversalOfId: original._id,
          returnNumber: `RET-${day}-${await counterRepository.next(`RETURN_${day}`, session)}`,
          saleId: sale._id,
          items: lines.map((line) => ({
            ...line,
            quantityMilli: -line.quantityMilli,
            valuePaisa: -line.valuePaisa,
          })),
          refundAmountPaisa: -original.refundAmountPaisa,
          refunds: negated,
          reason,
          recordedBy: actor.id,
        },
        session,
      );

      const dto = toSaleDto(updated);
      await auditRepository.record(
        actor,
        {
          action: "SALE_RETURN_REVERSED",
          entityType: "Sale",
          entityId: sale._id.toString(),
          previousValues: toSaleDto(sale),
          newValues: dto,
          reason,
        },
        session,
      );
      return dto;
    });
  },

  async returnsFor(saleId: string): Promise<SaleReturnsDto> {
    const sale = await saleRepository.findById(saleId);
    if (!sale) throw notFound("Sale");
    const [records, customer] = await Promise.all([
      saleReturnRepository.forSale(saleId),
      sale.customerId ? customerRepository.findById(sale.customerId.toString()) : null,
    ]);
    return {
      customerDuePaisa: customer?.outstandingBalancePaisa ?? 0,
      returns: records.map((record) => ({
        id: record._id.toString(),
        returnNumber: record.returnNumber,
        businessDate: record.businessDate,
        summary: record.items
          .map((item) => `${item.productNameSnapshot} x ${formatQuantity(item.quantityMilli!)}`)
          .join(", "),
        refundAmountPaisa: record.refundAmountPaisa,
        creditNotePaisa: record.refunds!.creditNotePaisa,
        reason: record.reason,
        reversal: reversalState(record),
      })),
    };
  },
};
