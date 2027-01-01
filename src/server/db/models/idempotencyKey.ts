import mongoose, { model, Schema, type InferSchemaType, type Model } from "mongoose";

const idempotencyKeySchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    route: { type: String, required: true },
    requestHash: { type: String, required: true },
    responseBody: { type: Schema.Types.Mixed, required: true },
    createdAt: { type: Date, default: Date.now, expires: 86400 },
  },
  { collection: "idempotency_keys" },
);

export const IdempotencyKey =
  (mongoose.models.IdempotencyKey as Model<InferSchemaType<typeof idempotencyKeySchema>>) ??
  model("IdempotencyKey", idempotencyKeySchema);
