import mongoose, { model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";

const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    isActive: { type: Boolean, required: true, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, collection: "expense_categories" },
);

// Case-insensitive, so "Rent" and "rent" cannot both exist
categorySchema.index({ name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

export type CategoryRecord = InferSchemaType<typeof categorySchema> & { _id: Types.ObjectId };

export const ExpenseCategory =
  (mongoose.models.ExpenseCategory as Model<InferSchemaType<typeof categorySchema>>) ??
  model("ExpenseCategory", categorySchema);
