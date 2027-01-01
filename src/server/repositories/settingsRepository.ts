import type { ClientSession } from "mongoose";
import { DEFAULT_WEEKLY_HOLIDAYS } from "@/shared/calendar";
import type { UpdateSettingsInput } from "@/shared/schemas/calendar";
import { connectDb } from "../db/connection";
import { SystemSettings } from "../db/models/systemSettings";

const SETTINGS_ID = "COMPANY_SETTINGS";

export const settingsRepository = {
  async get(session?: ClientSession) {
    await connectDb();
    const saved = await SystemSettings.findById(SETTINGS_ID)
      .session(session ?? null)
      .lean();
    return {
      weeklyHolidays: [...(saved?.weeklyHolidays ?? DEFAULT_WEEKLY_HOLIDAYS)],
      allowCashierExpenses: saved?.allowCashierExpenses ?? true,
    };
  },

  async save(changes: UpdateSettingsInput, session: ClientSession) {
    await SystemSettings.updateOne({ _id: SETTINGS_ID }, changes, { upsert: true, session });
  },
};
