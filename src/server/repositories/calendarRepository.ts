import type { ClientSession, Types } from "mongoose";
import type { DayType } from "@/shared/calendar";
import { connectDb } from "../db/connection";
import { CalendarDay } from "../db/models/calendarDay";

export interface CalendarDayRecord {
  _id: Types.ObjectId;
  date: string;
  dayType: DayType;
  title: string;
}

export const calendarRepository = {

  async findByDate(date: string, session?: ClientSession) {
    await connectDb();
    return CalendarDay.findOne({ date })
      .session(session ?? null)
      .lean<CalendarDayRecord>();
  },

  async findByMonth(month: string) {
    await connectDb();
    return CalendarDay.find({ date: { $gte: `${month}-01`, $lte: `${month}-31` } })
      .sort({ date: 1 })
      .lean<CalendarDayRecord[]>();
  },

  async save({ date, ...fields }: Record<string, string>, session: ClientSession) {
    const day = await CalendarDay.findOneAndUpdate({ date }, fields, {
      upsert: true,
      session,
      returnDocument: "after",
    }).lean<CalendarDayRecord>();
    return day!;
  },

  async remove(id: string, session: ClientSession) {
    return CalendarDay.findByIdAndDelete(id, { session }).lean<CalendarDayRecord>();
  },
};
