import mongoose, { model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";

// Negative on the entry that undoes a return
const amount = { type: Number, required: true, default: 0 };

const saleReturnSchema = new Schema(
  {
    returnNumber: { type: String, required: true, unique: true },
    saleId: { type: Schema.Types.ObjectId, ref: "Sale", required: true },
    daybookId: { type: Schema.Types.ObjectId, ref: "Daybook", required: true },
    businessDate: { type: String, required: true },
    items: [
      {
        _id: false,
        line: Number,
        productId: { type: Schema.Types.ObjectId, ref: "Product" },
        productNameSnapshot: String,
        quantityMilli: Number,
        // Before any bill discount
        valuePaisa: Number,
      },
    ],
    refundAmountPaisa: amount,
    refunds: { creditNotePaisa: amount, cashPaisa: amount, qrPaisa: amount, bankPaisa: amount },
    reason: { type: String, required: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    // A reversal is a second, negative entry; the two point at each other
    reversalOfId: Schema.Types.ObjectId,
    reversedById: Schema.Types.ObjectId,
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "sale_returns" },
);

saleReturnSchema.index({ daybookId: 1 });
saleReturnSchema.index({ saleId: 1 });
saleReturnSchema.index({ businessDate: 1 });

export type SaleReturnRecord = InferSchemaType<typeof saleReturnSchema> & {
  _id: Types.ObjectId;
};

export const SaleReturn =
  (mongoose.models.SaleReturn as Model<InferSchemaType<typeof saleReturnSchema>>) ??
  model("SaleReturn", saleReturnSchema);
