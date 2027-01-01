import type { ClientSession } from "mongoose";
import { isHoliday } from "@/shared/calendar";
import type { Role } from "@/shared/constants";
import { toBusinessDate } from "@/shared/date";
import type { DaybookStatus } from "@/shared/daybook";
import type {
  CloseDaybookInput,
  ListDaybooksInput,
  OpenDaybookInput,
  ReopenDaybookInput,
} from "@/shared/schemas/daybook";
import type { ActiveDaybookDto, DaybookDto } from "@/shared/types";
import type { DaybookRecord } from "../db/models/daybook";
import { withTransaction } from "../db/transaction";
import { AppError, notFound } from "../http/errors";
import { auditRepository, type Actor } from "../repositories/auditRepository";
import { calendarRepository } from "../repositories/calendarRepository";
import { daybookRepository } from "../repositories/daybookRepository";
import { settingsRepository } from "../repositories/settingsRepository";
import { currentBalances, daybookActivity } from "./daybookLedger";
import { toDaybookDto } from "./daybookMapper";
import { runIdempotent, type IdempotentRequest } from "./idempotency";

const ALREADY_OPEN = () =>
  new AppError(409, "DAYBOOK_ALREADY_OPEN", "Close the open daybook before starting another");
const STATE_CHANGED = (message: string) => new AppError(409, "DAYBOOK_STATE", message);

async function isHolidayDate(date: string, session?: ClientSession) {
  const { weeklyHolidays } = await settingsRepository.get(session);
  const entry = await calendarRepository.findByDate(date, session);
  return isHoliday(date, weeklyHolidays, entry?.dayType);
}

function openingFor(latest: DaybookRecord | null, entered: OpenDaybookInput["openingBalances"]) {
  const closing = latest?.closingSummary;
  if (!latest) {
    if (!entered) {
      throw new AppError(400, "VALIDATION_ERROR", "Enter the opening balances for the first day");
    }
    return { ...entered, receivablesPaisa: 0 };
  }
  if (entered) {
    throw new AppError(400, "VALIDATION_ERROR", "Opening balances carry forward automatically");
  }
  if (!closing) throw ALREADY_OPEN();
  // Counted cash, not expected cash, so a shortage is not repeated every following day
  const { qrPaisa, bankPaisa, receivablesPaisa } = closing.expected;
  return { cashPaisa: closing.actualCashCountedPaisa, qrPaisa, bankPaisa, receivablesPaisa };
}

function audit(
  actor: Actor,
  action: string,
  daybook: DaybookDto,
  session: ClientSession,
  extra: { previousValues?: unknown; reason?: string } = {},
) {
  return auditRepository.record(
    actor,
    { action, entityType: "Daybook", entityId: daybook.id, newValues: daybook, ...extra },
    session,
  );
}

export const daybookService = {
  async getActive(role: Role): Promise<ActiveDaybookDto> {
    const today = toBusinessDate();
    const [daybook, latest, isTodayHoliday] = await Promise.all([
      daybookRepository.findActive(),
      daybookRepository.findLatest(),
      isHolidayDate(today),
    ]);
    const current = daybook && role === "ADMIN" ? await currentBalances(daybook) : null;
    const activity = current && (await daybookActivity(daybook!, current.paymentTotals));
    const summary = daybook && toDaybookDto(daybook);

    return {
      today,
      isTodayHoliday,
      needsOpeningBalances: !latest,
      daybook: summary && {
        id: summary.id,
        businessDate: summary.businessDate,
        status: summary.status,
      },
      activity,
      balances: current?.balances ?? null,
    };
  },

  async list(query: ListDaybooksInput) {
    const { items, total } = await daybookRepository.list(query);
    return { daybooks: items.map(toDaybookDto), meta: { ...query, total } };
  },

  async open(input: OpenDaybookInput, actor: Actor) {
    const { businessDate, confirmHolidayOverride, openingBalances } = input;
    if (businessDate > toBusinessDate()) {
      throw new AppError(400, "VALIDATION_ERROR", "A daybook cannot be opened for a future date");
    }

    try {
      return await withTransaction(async (session) => {
        if (await daybookRepository.findActive(session)) throw ALREADY_OPEN();
        const latest = await daybookRepository.findLatest(session);
        if (latest && businessDate <= latest.businessDate) {
          throw new AppError(
            409,
            "DAYBOOK_DATE",
            `The date must be after the last daybook (${latest.businessDate})`,
          );
        }
        const holiday = await isHolidayDate(businessDate, session);
        if (holiday && !confirmHolidayOverride) {
          throw new AppError(409, "HOLIDAY_CONFIRMATION_REQUIRED", `${businessDate} is a holiday`);
        }

        const daybook = toDaybookDto(
          await daybookRepository.create(
            {
              businessDate,
              isExceptionalHolidayOpen: holiday,
              openingBalances: openingFor(latest, openingBalances),
              openedBy: actor.id,
            },
            session,
          ),
        );
        await audit(actor, "DAYBOOK_OPENED", daybook, session);
        return daybook;
      });
    } catch (error) {
      // Lost a race against another admin opening at the same moment
      if ((error as { code?: number }).code === 11000) throw ALREADY_OPEN();
      throw error;
    }
  },

  async setClosing(id: string, closing: boolean, actor: Actor) {
    const [from, to]: DaybookStatus[] = closing ? ["OPEN", "CLOSING"] : ["CLOSING", "OPEN"];
    return withTransaction(async (session) => {
      const record = await daybookRepository.transition(
        { _id: id, status: from },
        { status: to },
        session,
      );
      if (!record) throw STATE_CHANGED("The daybook has changed. Reload and try again.");
      const daybook = toDaybookDto(record);
      await audit(actor, closing ? "DAYBOOK_CLOSING" : "DAYBOOK_CLOSING_CANCELLED", daybook, session);
      return daybook;
    });
  },

  async close(
    id: string,
    input: CloseDaybookInput,
    actor: Actor,
    request: Omit<IdempotentRequest, "payload">,
  ) {
    return runIdempotent({ ...request, payload: input }, actor, async (session) => {
      const current = await daybookRepository.findById(id, session);
      if (!current) throw notFound("Daybook");
      if (current.status !== "CLOSING") throw STATE_CHANGED("Start closing the daybook first");

      const { balances, movementTotals, paymentTotals, expenseTotals } = await currentBalances(
        current,
        session,
      );
      const activity = await daybookActivity(current, paymentTotals, session);
      const variance = input.actualCashCountedPaisa - balances.cashPaisa;
      if (variance !== 0 && input.varianceNotes.length < 3) {
        throw new AppError(400, "VALIDATION_ERROR", "Explain the cash difference in the notes");
      }

      const record = await daybookRepository.transition(
        { _id: id, status: "CLOSING" },
        {
          status: "CLOSED",
          closedBy: actor.id,
          closedAt: new Date(),
          closingSummary: {
            expected: balances,
            actualCashCountedPaisa: input.actualCashCountedPaisa,
            cashVariancePaisa: variance,
            varianceNotes: input.varianceNotes || undefined,
            movementTotals,
            paymentTotals,
            expenseTotals,
            activity,
          },
        },
        session,
      );
      if (!record) throw STATE_CHANGED("The daybook has changed. Reload and try again.");
      const daybook = toDaybookDto(record);
      await audit(actor, "DAYBOOK_CLOSED", daybook, session);
      return daybook;
    });
  },

  async reopen(id: string, { reason }: ReopenDaybookInput, actor: Actor) {
    return withTransaction(async (session) => {
      const current = await daybookRepository.findById(id, session);
      if (!current) throw notFound("Daybook");
      const latest = await daybookRepository.findLatest(session);
      if (!latest?._id.equals(current._id)) {
        throw STATE_CHANGED("Only the most recent daybook can be reopened");
      }

      const record = await daybookRepository.transition(
        { _id: id, status: "CLOSED" },
        {
          status: "OPEN",
          $unset: { closingSummary: 1, closedBy: 1, closedAt: 1 },
          $push: { reopenHistory: { reopenedBy: actor.id, reopenedAt: new Date(), reason } },
        },
        session,
      );
      if (!record) throw STATE_CHANGED("This daybook is not closed");
      const daybook = toDaybookDto(record);
      await audit(actor, "DAYBOOK_REOPENED", daybook, session, {
        previousValues: toDaybookDto(current),
        reason,
      });
      return daybook;
    });
  },
};
