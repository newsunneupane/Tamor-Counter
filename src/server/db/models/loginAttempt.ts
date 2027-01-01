import mongoose, { model, Schema, type InferSchemaType, type Model } from "mongoose";

const loginAttemptSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    count: { type: Number, required: true },
    expiresAt: { type: Date, required: true },
  },
  { collection: "login_attempts" },
);

loginAttemptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const LoginAttempt =
  (mongoose.models.LoginAttempt as Model<InferSchemaType<typeof loginAttemptSchema>>) ??
  model("LoginAttempt", loginAttemptSchema);
