import mongoose, { model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";
import { MOVEMENT_TYPES, REFERENCE_TYPES } from "@/shared/inventory";

const stockMovementSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    movementType: { type: String, required: true, enum: MOVEMENT_TYPES },
    quantityChangeMilli: { type: Number, required: true },
    previousStockMilli: { type: Number, required: true },
    newStockMilli: { type: Number, required: true },
    reason: { type: String, required: true, minlength: 3 },
    referenceType: { type: String, required: true, enum: REFERENCE_TYPES },
    referenceId: Schema.Types.ObjectId,
    businessDate: { type: String, required: true },
    // A reversal is a second, negative entry; the two point at each other
    reversalOfId: Schema.Types.ObjectId,
    reversedById: Schema.Types.ObjectId,
    performedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "stock_movements" },
);

stockMovementSchema.index({ productId: 1, createdAt: -1 });
stockMovementSchema.index({ referenceId: 1 });
stockMovementSchema.index({ movementType: 1, createdAt: -1 });
stockMovementSchema.index({ createdAt: -1 });
stockMovementSchema.index({ businessDate: 1 });

export type StockMovementRecord = InferSchemaType<typeof stockMovementSchema> & {
  _id: Types.ObjectId;
};

export const StockMovement =
  (mongoose.models.StockMovement as Model<InferSchemaType<typeof stockMovementSchema>>) ??
  model("StockMovement", stockMovementSchema);
