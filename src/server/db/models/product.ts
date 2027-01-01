import mongoose, { model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";
import { UNITS } from "@/shared/quantity";

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    sku: { type: String, uppercase: true },
    category: { type: String, required: true, default: "General" },
    description: String,
    unit: { type: String, required: true, enum: UNITS },
    currentStockMilli: { type: Number, required: true, default: 0 },
    minStockAlertMilli: { type: Number, required: true, default: 5000, min: 0 },
    defaultSellingPricePaisa: { type: Number, min: 0 },
    isActive: { type: Boolean, required: true, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

productSchema.index({ sku: 1 }, { unique: true, sparse: true });
productSchema.index({ isActive: 1, name: 1 });

export type ProductRecord = InferSchemaType<typeof productSchema> & { _id: Types.ObjectId };

export const Product =
  (mongoose.models.Product as Model<InferSchemaType<typeof productSchema>>) ??
  model("Product", productSchema);
