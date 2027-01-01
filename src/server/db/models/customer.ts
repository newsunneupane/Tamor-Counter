import mongoose, { model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";
import { CUSTOMER_STATUSES } from "@/shared/sale";

const amount = { type: Number, required: true, default: 0, min: 0 };

const customerSchema = new Schema(
  {
    customerCode: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, unique: true },
    address: String,
    openingBalancePaisa: amount,
    totalPurchasesPaisa: amount,
    totalPaidPaisa: amount,
    outstandingBalancePaisa: amount,
    status: { type: String, required: true, enum: CUSTOMER_STATUSES, default: "ACTIVE" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

customerSchema.index({ outstandingBalancePaisa: -1 });
customerSchema.index({ name: 1 });

export type CustomerRecord = InferSchemaType<typeof customerSchema> & { _id: Types.ObjectId };

export const Customer =
  (mongoose.models.Customer as Model<InferSchemaType<typeof customerSchema>>) ??
  model("Customer", customerSchema);
