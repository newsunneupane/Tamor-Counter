import mongoose, { model, Schema, type InferSchemaType, type Model } from "mongoose";
import { CASH_MOVEMENT_TYPES } from "@/shared/daybook";

const cashMovementSchema = new Schema(
  {
    daybookId: { type: Schema.Types.ObjectId, ref: "Daybook", required: true },
    businessDate: { type: String, required: true },
    movementType: { type: String, required: true, enum: CASH_MOVEMENT_TYPES },
    // Negative on a reversal
    amountPaisa: { type: Number, required: true },
    referenceNumber: String,
    notes: { type: String, required: true },
    // A reversal is a second, negative entry; the two point at each other
    reversalOfId: Schema.Types.ObjectId,
    reversedById: Schema.Types.ObjectId,
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "cash_movements" },
);

cashMovementSchema.index({ daybookId: 1, movementType: 1 });
cashMovementSchema.index({ daybookId: 1, createdAt: -1 });
cashMovementSchema.index({ businessDate: 1 });

export const CashMovement =
  (mongoose.models.CashMovement as Model<InferSchemaType<typeof cashMovementSchema>>) ??
  model("CashMovement", cashMovementSchema);
