import mongoose, { model, Schema, type InferSchemaType, type Model } from "mongoose";
import { DAY_TYPES } from "@/shared/calendar";

const calendarDaySchema = new Schema(
  {
    date: { type: String, required: true, unique: true },
    dayType: { type: String, required: true, enum: DAY_TYPES },
    title: { type: String, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, collection: "business_calendar" },
);

export const CalendarDay =
  (mongoose.models.CalendarDay as Model<InferSchemaType<typeof calendarDaySchema>>) ??
  model("CalendarDay", calendarDaySchema);
