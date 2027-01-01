import mongoose, { model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";
import { LEDGER_TYPES } from "@/shared/sale";

const ledgerSchema = new Schema(
  {
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true },
    daybookId: { type: Schema.Types.ObjectId, ref: "Daybook", required: true },
    businessDate: { type: String, required: true },
    entryType: { type: String, required: true, enum: LEDGER_TYPES },
    debitPaisa: { type: Number, required: true, default: 0, min: 0 },
    creditPaisa: { type: Number, required: true, default: 0, min: 0 },
    balanceAfterPaisa: { type: Number, required: true, min: 0 },
    referenceType: { type: String, required: true, enum: ["SALE", "PAYMENT", "MANUAL"] },
    referenceId: Schema.Types.ObjectId,
    notes: String,
    // A reversal is a second, negative entry; the two point at each other
    reversalOfId: Schema.Types.ObjectId,
    reversedById: Schema.Types.ObjectId,
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "customer_ledger" },
);

ledgerSchema.index({ customerId: 1, createdAt: -1 });
ledgerSchema.index({ daybookId: 1, entryType: 1 });
ledgerSchema.index({ businessDate: 1 });

export type LedgerRecord = InferSchemaType<typeof ledgerSchema> & {
  _id: Types.ObjectId;
  createdAt: Date;
};

export const CustomerLedger =
  (mongoose.models.CustomerLedger as Model<InferSchemaType<typeof ledgerSchema>>) ??
  model("CustomerLedger", ledgerSchema);
