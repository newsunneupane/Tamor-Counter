import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { CalendarDay } from "@/server/db/models/calendarDay";
import { CashMovement } from "@/server/db/models/cashMovement";
import { Daybook } from "@/server/db/models/daybook";
import type { Actor } from "@/server/repositories/auditRepository";
import { calendarService } from "@/server/services/calendarService";
import { cashMovementService } from "@/server/services/cashMovementService";
import { daybookService } from "@/server/services/daybookService";
import { isHoliday } from "@/shared/calendar";
import { createCashMovementSchema, openDaybookSchema } from "@/shared/schemas/daybook";
import { useTestDatabase } from "./db";

useTestDatabase();

const actor: Actor = { id: "65a100000000000000000000", role: "ADMIN", ipAddress: "test" };
const request = () => ({ key: randomUUID() as string, route: "test" });
const opening = { cashPaisa: 1_000_000, qrPaisa: 0, bankPaisa: 5_000_000 };

// 2026-01-01 is a Thursday, 2026-01-03 a Saturday
const open = (businessDate: string, extra: Record<string, unknown> = {}) =>
  daybookService.open(openDaybookSchema.parse({ businessDate, ...extra }), actor);

const move = (movementType: string, amountPaisa: number) =>
  cashMovementService.record(
    createCashMovementSchema.parse({ movementType, amountPaisa, notes: "test note" }),
    actor,
    request(),
  );

async function close(id: string, actualCashCountedPaisa: number, varianceNotes = "") {
  await daybookService.setClosing(id, true, actor);
  return daybookService.close(id, { actualCashCountedPaisa, varianceNotes }, actor, request());
}

beforeEach(async () => {
  await Promise.all([Daybook.deleteMany(), CashMovement.deleteMany(), CalendarDay.deleteMany()]);
});

describe("holidays", () => {
  it("lets a specific mark override the weekly holiday", () => {
    expect(isHoliday("2026-01-03", [6])).toBe(true);
    expect(isHoliday("2026-01-03", [6], "WORKING_OVERRIDE")).toBe(false);
    expect(isHoliday("2026-01-01", [6], "HOLIDAY")).toBe(true);
  });

  it("requires confirmation to open on a holiday", async () => {
    await calendarService.saveDay(
      { date: "2026-01-01", dayType: "HOLIDAY", title: "New year" },
      actor,
    );
    await expect(open("2026-01-01", { openingBalances: opening })).rejects.toMatchObject({
      code: "HOLIDAY_CONFIRMATION_REQUIRED",
    });
    const day = await open("2026-01-01", {
      openingBalances: opening,
      confirmHolidayOverride: true,
    });
    expect(day.isExceptionalHolidayOpen).toBe(true);
  });
});

describe("daybook lifecycle", () => {
  it("allows only one active daybook, even when opened at the same moment", async () => {
    const results = await Promise.allSettled([
      open("2026-01-01", { openingBalances: opening }),
      open("2026-01-02", { openingBalances: opening }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await Daybook.countDocuments()).toBe(1);
  });

  it("closes with the cash counted and carries it forward", async () => {
    const day = await open("2026-01-01", { openingBalances: opening });
    await move("CASH_DEPOSIT_TO_BANK", 500_000);

    await expect(close(day.id, 495_000)).rejects.toMatchObject({ status: 400 });
    const closed = await daybookService.close(
      day.id,
      { actualCashCountedPaisa: 495_000, varianceNotes: "miscounted change" },
      actor,
      request(),
    );
    expect(closed.closing).toMatchObject({
      expected: { cashPaisa: 500_000, bankPaisa: 5_500_000 },
      cashVariancePaisa: -5000,
    });

    const next = await open("2026-01-02");
    expect(next.opening).toMatchObject({ cashPaisa: 495_000, bankPaisa: 5_500_000 });
  });

  it("refuses postings while closing or closed, and overdrawn movements", async () => {
    await expect(move("OWNER_CASH_INJECTION", 100)).rejects.toMatchObject({ status: 403 });
    const day = await open("2026-01-01", { openingBalances: opening });
    await expect(move("OWNER_DRAWING", 2_000_000)).rejects.toMatchObject({
      code: "INSUFFICIENT_BALANCE",
    });
    await daybookService.setClosing(day.id, true, actor);
    await expect(move("OWNER_CASH_INJECTION", 100)).rejects.toMatchObject({ status: 403 });
  });

  it("never lets concurrent movements overdraw cash", async () => {
    await open("2026-01-01", { openingBalances: opening });
    const results = await Promise.allSettled([
      move("OWNER_DRAWING", 800_000),
      move("OWNER_DRAWING", 800_000),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });

  it("reopens only the latest closed daybook", async () => {
    const first = await open("2026-01-01", { openingBalances: opening });
    await close(first.id, opening.cashPaisa);
    const second = await open("2026-01-02");
    await close(second.id, opening.cashPaisa);

    const reason = { reason: "missed entry" };
    await expect(daybookService.reopen(first.id, reason, actor)).rejects.toMatchObject({
      status: 409,
    });
    expect(await daybookService.reopen(second.id, reason, actor)).toMatchObject({
      status: "OPEN",
      closing: null,
    });
  });

  it("hides balances from cashiers", async () => {
    await open("2026-01-01", { openingBalances: opening });
    expect((await daybookService.getActive("CASHIER")).balances).toBeNull();
    expect((await daybookService.getActive("ADMIN")).balances).toMatchObject(opening);
  });
});
