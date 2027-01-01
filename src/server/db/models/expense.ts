import mongoose, { model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";
import { PAYMENT_METHODS } from "@/shared/sale";

const expenseSchema = new Schema(
  {
    expenseNumber: { type: String, required: true, unique: true },
    daybookId: { type: Schema.Types.ObjectId, ref: "Daybook", required: true },
    businessDate: { type: String, required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "ExpenseCategory", required: true },
    categoryNameSnapshot: { type: String, required: true },
    description: { type: String, required: true },
    // Negative on a reversal
    amountPaisa: { type: Number, required: true },
    paymentMethod: { type: String, required: true, enum: PAYMENT_METHODS },
    // A reversal is a second, negative entry; the two point at each other
    reversalOfId: Schema.Types.ObjectId,
    reversedById: Schema.Types.ObjectId,
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    recordedByName: { type: String, required: true },
  },
  { timestamps: true },
);

expenseSchema.index({ daybookId: 1, paymentMethod: 1 });
expenseSchema.index({ businessDate: 1, categoryId: 1 });
expenseSchema.index({ createdAt: -1 });

export type ExpenseRecord = InferSchemaType<typeof expenseSchema> & {
  _id: Types.ObjectId;
  createdAt: Date;
};

export const Expense =
  (mongoose.models.Expense as Model<InferSchemaType<typeof expenseSchema>>) ??
  model("Expense", expenseSchema);
