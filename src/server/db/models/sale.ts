import mongoose, { model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";
import { SALE_STATUSES } from "@/shared/sale";

const amount = { type: Number, required: true, min: 0 };

const itemSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    productNameSnapshot: { type: String, required: true },
    skuSnapshot: String,
    unitSnapshot: { type: String, required: true },
    quantityMilli: { type: Number, required: true, min: 1 },
    defaultPriceSnapshotPaisa: Number,
    returnedQuantityMilli: { type: Number, required: true, default: 0 },
    actualSellingPricePaisa: amount,
    lineSubtotalPaisa: amount,
  },
  { _id: false },
);

const saleSchema = new Schema(
  {
    saleNumber: { type: String, required: true, unique: true },
    daybookId: { type: Schema.Types.ObjectId, ref: "Daybook", required: true },
    businessDate: { type: String, required: true },
    cashierId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    cashierNameSnapshot: { type: String, required: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer" },
    customerNameSnapshot: String,
    items: { type: [itemSchema], required: true },
    subtotalPaisa: amount,
    discountPaisa: amount,
    totalAmountPaisa: amount,
    paidAmountPaisa: amount,
    creditAmountPaisa: amount,
    paymentSummary: {
      cashPaisa: amount,
      qrPaisa: amount,
      bankPaisa: amount,
      creditPaisa: amount,
    },
    status: {
      type: String,
      required: true,
      enum: SALE_STATUSES,
      default: "COMPLETED",
    },
    returnedAmountPaisa: { type: Number, required: true, default: 0 },
    returnedCreditPaisa: { type: Number, required: true, default: 0 },
    reversalReason: String,
    reversedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reversedAt: Date,
    notes: String,
  },
  { timestamps: true },
);

saleSchema.index({ daybookId: 1, createdAt: -1 });
saleSchema.index({ daybookId: 1, cashierId: 1, createdAt: -1 });
saleSchema.index({ businessDate: 1, status: 1 });
saleSchema.index({ customerId: 1, createdAt: -1 });
saleSchema.index({ createdAt: -1 });

export type SaleRecord = InferSchemaType<typeof saleSchema> & {
  _id: Types.ObjectId;
  createdAt: Date;
};

export const Sale =
  (mongoose.models.Sale as Model<InferSchemaType<typeof saleSchema>>) ?? model("Sale", saleSchema);
