import mongoose, { model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";
import { ROLES } from "@/shared/constants";

const permissionsSchema = new Schema(
  {
    canRecordExpenses: { type: Boolean, required: true, default: true },
    maxExpenseLimitPaisa: { type: Number, default: null },
    canRecordBankExpenses: { type: Boolean, required: true, default: false },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true },
    username: { type: String, required: true, lowercase: true, unique: true },
    email: { type: String, lowercase: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, required: true, enum: ROLES },
    permissions: { type: permissionsSchema, required: true, default: () => ({}) },
    isActive: { type: Boolean, required: true, default: true },
    sessionVersion: { type: Number, required: true, default: 0 },
    lastLoginAt: Date,
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

userSchema.index({ email: 1 }, { unique: true, sparse: true });
userSchema.index({ role: 1, isActive: 1 });

export type UserRecord = InferSchemaType<typeof userSchema> & { _id: Types.ObjectId };

export const User =
  (mongoose.models.User as Model<InferSchemaType<typeof userSchema>>) ?? model("User", userSchema);
