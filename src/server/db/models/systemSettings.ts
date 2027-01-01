import mongoose, { model, Schema, type InferSchemaType, type Model } from "mongoose";

const systemSettingsSchema = new Schema(
  {
    _id: { type: String, required: true },
    // No array default, or saving another setting would wipe the weekly holidays
    weeklyHolidays: { type: [Number], default: undefined },
    allowCashierExpenses: Boolean,
  },
  { timestamps: true, collection: "system_settings" },
);

export const SystemSettings =
  (mongoose.models.SystemSettings as Model<InferSchemaType<typeof systemSettingsSchema>>) ??
  model("SystemSettings", systemSettingsSchema);
