import { ACCOUNT_LABELS, CASH_MOVEMENT_EFFECTS, type Account } from "@/shared/daybook";
import type { CreateCashMovementInput, ListCashMovementsInput } from "@/shared/schemas/daybook";
import { formatMoney } from "@/shared/money";
import { CashMovement } from "../db/models/cashMovement";
import { AppError } from "../http/errors";
import { auditRepository, type Actor } from "../repositories/auditRepository";
import { cashMovementRepository, type CashMovementRow } from "../repositories/cashMovementRepository";
import { assertAccountsCovered, currentBalances, lockOpenDaybook } from "./daybookLedger";
import { toCashMovementDto } from "./daybookMapper";
import { runIdempotent, type IdempotentRequest } from "./idempotency";
import { claimReversal } from "./reversal";

export const cashMovementService = {
  async list(query: ListCashMovementsInput) {
    const { items, total } = await cashMovementRepository.list(query);
    return {
      movements: items.map(toCashMovementDto),
      meta: { page: query.page, limit: query.limit, total },
    };
  },

  async record(
    input: CreateCashMovementInput,
    actor: Actor,
    request: Omit<IdempotentRequest, "payload">,
  ) {
    return runIdempotent({ ...request, payload: input }, actor, async (session) => {
      const daybook = await lockOpenDaybook(session);
      const { balances } = await currentBalances(daybook, session);

      for (const [account, sign] of Object.entries(CASH_MOVEMENT_EFFECTS[input.movementType])) {
        const available = balances[account as Account];
        if (sign < 0 && input.amountPaisa > available) {
          throw new AppError(
            409,
            "INSUFFICIENT_BALANCE",
            `${ACCOUNT_LABELS[account as Account]} holds only ${formatMoney(available)}`,
          );
        }
      }

      const id = await cashMovementRepository.create(
        {
          ...input,
          daybookId: daybook._id,
          businessDate: daybook.businessDate,
          recordedBy: actor.id,
        },
        session,
      );
      await auditRepository.record(
        actor,
        { action: "CASH_MOVEMENT_RECORDED", entityType: "CashMovement", entityId: id, newValues: input },
        session,
      );
      return { id };
    });
  },

  async reverse(id: string, reason: string, actor: Actor, request: Omit<IdempotentRequest, "payload">) {
    return runIdempotent({ ...request, payload: { reason } }, actor, async (session) => {
      const daybook = await lockOpenDaybook(session);
      const { original, reversalId } = await claimReversal<CashMovementRow>(
        CashMovement,
        id,
        "Money transfer",
        session,
      );
      await cashMovementRepository.create(
        {
          _id: reversalId,
          reversalOfId: original._id,
          movementType: original.movementType,
          amountPaisa: -original.amountPaisa,
          notes: `Reversal: ${reason}`,
          daybookId: daybook._id,
          businessDate: daybook.businessDate,
          recordedBy: actor.id,
        },
        session,
      );
      await assertAccountsCovered(daybook, session);
      await auditRepository.record(
        actor,
        {
          action: "CASH_MOVEMENT_REVERSED",
          entityType: "CashMovement",
          entityId: id,
          newValues: { movementType: original.movementType, amountPaisa: -original.amountPaisa },
          reason,
        },
        session,
      );
      return { id: reversalId.toString() };
    });
  },
};
