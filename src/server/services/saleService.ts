import { Types, type ClientSession } from "mongoose";
import type { Role } from "@/shared/constants";
import { isValidForUnit, wholeUnitMessage } from "@/shared/quantity";
import { lineSubtotal, saleTotals, type PaymentMethod } from "@/shared/sale";
import type { CreateSaleInput, ListSalesInput } from "@/shared/schemas/sale";
import { AppError, notFound } from "../http/errors";
import { auditRepository, type Actor } from "../repositories/auditRepository";
import { counterRepository } from "../repositories/counterRepository";
import { customerRepository } from "../repositories/customerRepository";
import { daybookRepository } from "../repositories/daybookRepository";
import { ledgerRepository } from "../repositories/ledgerRepository";
import { paymentRepository } from "../repositories/paymentRepository";
import { productRepository } from "../repositories/productRepository";
import { saleRepository, type SaleScope } from "../repositories/saleRepository";
import { userRepository } from "../repositories/userRepository";
import { lockOpenDaybook } from "./daybookLedger";
import { runIdempotent, type IdempotentRequest } from "./idempotency";
import { toSaleDto } from "./saleMapper";
import { applyStockChange } from "./stockService";

const invalid = (message: string) => new AppError(400, "VALIDATION_ERROR", message);

function validateAmounts(input: CreateSaleInput) {
  const { totalAmountPaisa, subtotalPaisa } = saleTotals(input.items, input.discountPaisa);
  if (!Number.isSafeInteger(subtotalPaisa)) throw invalid("The sale amount is too large");
  if (totalAmountPaisa < 0) throw invalid("Discount is more than the bill");

  const paidAmountPaisa = input.payments.reduce((sum, leg) => sum + leg.amountPaisa, 0);
  if (paidAmountPaisa + input.creditAmountPaisa !== totalAmountPaisa) {
    throw invalid("Payments and credit must add up to the total");
  }
  return { subtotalPaisa, totalAmountPaisa, paidAmountPaisa };
}

async function chargeCustomer(
  input: CreateSaleInput,
  totals: { totalAmountPaisa: number; paidAmountPaisa: number },
  session: ClientSession,
) {
  if (!input.customerId) return null;
  const customer = await customerRepository.update(
    { _id: input.customerId, status: "ACTIVE" },
    {
      $inc: {
        totalPurchasesPaisa: totals.totalAmountPaisa,
        totalPaidPaisa: totals.paidAmountPaisa,
        outstandingBalancePaisa: input.creditAmountPaisa,
      },
    },
    session,
  );
  if (!customer) throw invalid("That customer cannot be used for a sale");
  return customer;
}

async function takeStock(
  items: CreateSaleInput["items"],
  sale: { id: string; businessDate: string },
  actor: Actor,
  session: ClientSession,
) {
  const lines = [];
  for (const item of items) {
    const product = await productRepository.findById(item.productId, session);
    if (!product?.isActive) throw invalid("A product in the cart is no longer on sale");
    if (!isValidForUnit(item.quantityMilli, product.unit)) {
      throw invalid(`${product.name}: ${wholeUnitMessage(product.unit)}`);
    }
    await applyStockChange(
      {
        product,
        movementType: "STOCK_SOLD",
        changeMilli: -item.quantityMilli,
        reason: "Counter sale",
        referenceType: "SALE",
        referenceId: sale.id,
        businessDate: sale.businessDate,
      },
      actor,
      session,
    );
    lines.push({
      ...item,
      productNameSnapshot: product.name,
      skuSnapshot: product.sku,
      unitSnapshot: product.unit,
      defaultPriceSnapshotPaisa: product.defaultSellingPricePaisa,
      lineSubtotalPaisa: lineSubtotal(item.quantityMilli, item.actualSellingPricePaisa),
    });
  }
  return lines;
}

/** Cashiers see only their own sales in the active daybook. */
async function scopeFor(userId: string, role: Role): Promise<SaleScope | null | "NONE"> {
  if (role === "ADMIN") return null;
  const daybook = await daybookRepository.findActive();
  return daybook ? { cashierId: userId, daybookId: daybook._id.toString() } : "NONE";
}

export const saleService = {
  async create(input: CreateSaleInput, actor: Actor, request: Omit<IdempotentRequest, "payload">) {
    const totals = validateAmounts(input);

    return runIdempotent({ ...request, payload: input }, actor, async (session) => {
      const daybook = await lockOpenDaybook(session);
      const { businessDate } = daybook;
      const saleId = new Types.ObjectId();
      const day = businessDate.replaceAll("-", "");
      const saleNumber = `INV-${day}-${await counterRepository.next(`SALE_${day}`, session)}`;

      const items = await takeStock(input.items, { id: saleId.toString(), businessDate }, actor, session);
      const customer = await chargeCustomer(input, totals, session);
      const cashier = await userRepository.findById(actor.id, session);

      const paid = (method: PaymentMethod) =>
        input.payments.find((leg) => leg.method === method)?.amountPaisa ?? 0;

      const sale = await saleRepository.create(
        {
          ...totals,
          _id: saleId,
          saleNumber,
          daybookId: daybook._id,
          businessDate,
          cashierId: actor.id,
          cashierNameSnapshot: cashier!.fullName,
          customerId: customer?._id,
          customerNameSnapshot: customer?.name,
          items,
          discountPaisa: input.discountPaisa,
          creditAmountPaisa: input.creditAmountPaisa,
          paymentSummary: {
            cashPaisa: paid("CASH"),
            qrPaisa: paid("QR"),
            bankPaisa: paid("BANK"),
            creditPaisa: input.creditAmountPaisa,
          },
          notes: input.notes || undefined,
        },
        session,
      );

      await paymentRepository.createMany(
        input.payments.map((leg) => ({
          ...leg,
          daybookId: daybook._id,
          businessDate,
          sourceType: "SALE",
          direction: "INFLOW",
          saleId,
          customerId: customer?._id,
          recordedBy: actor.id,
        })),
        session,
      );

      if (customer && input.creditAmountPaisa > 0) {
        await ledgerRepository.create(
          {
            customerId: customer._id,
            daybookId: daybook._id,
            businessDate,
            entryType: "CREDIT_SALE",
            debitPaisa: input.creditAmountPaisa,
            balanceAfterPaisa: customer.outstandingBalancePaisa,
            referenceType: "SALE",
            referenceId: saleId,
            notes: saleNumber,
            recordedBy: actor.id,
          },
          session,
        );
      }

      const dto = toSaleDto(sale);
      await auditRepository.record(
        actor,
        { action: "SALE_CREATED", entityType: "Sale", entityId: dto.id, newValues: dto },
        session,
      );
      return dto;
    });
  },

  async list(query: ListSalesInput, userId: string, role: Role) {
    const scope = await scopeFor(userId, role);
    const { items, total } =
      scope === "NONE" ? { items: [], total: 0 } : await saleRepository.list(query, scope);
    return { sales: items.map(toSaleDto), meta: { page: query.page, limit: query.limit, total } };
  },

  async get(id: string, userId: string, role: Role) {
    const sale = await saleRepository.findById(id);
    const allowed = sale && (role === "ADMIN" || sale.cashierId.toString() === userId);
    if (!allowed) throw notFound("Sale");
    return toSaleDto(sale);
  },
};
