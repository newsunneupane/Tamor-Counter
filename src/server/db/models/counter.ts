import mongoose, { model, Schema, type InferSchemaType, type Model } from "mongoose";

const counterSchema = new Schema(
  { _id: { type: String, required: true }, seq: { type: Number, required: true } },
  { versionKey: false },
);

export const Counter =
  (mongoose.models.Counter as Model<InferSchemaType<typeof counterSchema>>) ??
  model("Counter", counterSchema);
