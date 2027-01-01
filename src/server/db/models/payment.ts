import mongoose, { model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";
import { PAYMENT_METHODS } from "@/shared/sale";

const paymentSchema = new Schema(
  {
    daybookId: { type: Schema.Types.ObjectId, ref: "Daybook", required: true },
    businessDate: { type: String, required: true },
    sourceType: { type: String, required: true, enum: ["SALE", "CUSTOMER_REPAYMENT", "SALE_REFUND"] },
    direction: { type: String, required: true, enum: ["INFLOW", "OUTFLOW"] },
    method: { type: String, required: true, enum: PAYMENT_METHODS },
    // Negative on a reversal
    amountPaisa: { type: Number, required: true },
    // A reversal is a second, negative entry; the two point at each other
    reversalOfId: Schema.Types.ObjectId,
    reversedById: Schema.Types.ObjectId,
    saleId: { type: Schema.Types.ObjectId, ref: "Sale" },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer" },
    referenceNumber: String,
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, required: true, enum: ["POSTED", "REVERSED"], default: "POSTED" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

paymentSchema.index({ daybookId: 1, method: 1, direction: 1 });
paymentSchema.index({ saleId: 1 });
paymentSchema.index({ customerId: 1, createdAt: -1 });
paymentSchema.index({ businessDate: 1, status: 1 });

export type PaymentRecord = InferSchemaType<typeof paymentSchema> & { _id: Types.ObjectId };

export const Payment =
  (mongoose.models.Payment as Model<InferSchemaType<typeof paymentSchema>>) ??
  model("Payment", paymentSchema);
