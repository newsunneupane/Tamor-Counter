import mongoose, { model, Schema, type InferSchemaType, type Model, type Types } from "mongoose";
import { DAYBOOK_STATUSES } from "@/shared/daybook";

const amount = { type: Number, required: true, default: 0 };
const balances = { cashPaisa: amount, qrPaisa: amount, bankPaisa: amount, receivablesPaisa: amount };

const balancesSchema = new Schema(balances, { _id: false });

const closingSchema = new Schema(
  {
    expected: { type: balancesSchema, required: true },
    actualCashCountedPaisa: amount,
    cashVariancePaisa: amount,
    varianceNotes: String,
    movementTotals: [{ _id: false, type: { type: String }, amountPaisa: Number }],
    paymentTotals: [
      { _id: false, sourceType: String, direction: String, method: String, amountPaisa: Number },
    ],
    expenseTotals: [{ _id: false, method: String, amountPaisa: Number }],
    activity: {
      salesCount: Number,
      salesTotalPaisa: Number,
      creditSalesPaisa: Number,
      repaymentsPaisa: Number,
      returnsPaisa: Number,
      expensesPaisa: Number,
    },
  },
  { _id: false },
);

const daybookSchema = new Schema(
  {
    businessDate: { type: String, required: true, unique: true },
    status: { type: String, required: true, enum: DAYBOOK_STATUSES, default: "OPEN" },
    isExceptionalHolidayOpen: { type: Boolean, required: true, default: false },
    openingBalances: { type: balancesSchema, required: true },
    closingSummary: closingSchema,
    // Bumped by every posting, so closing and postings cannot interleave
    revision: { type: Number, required: true, default: 0 },
    openedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    openedAt: { type: Date, required: true, default: Date.now },
    closedBy: { type: Schema.Types.ObjectId, ref: "User" },
    closedAt: Date,
    reopenHistory: [
      {
        _id: false,
        reopenedBy: { type: Schema.Types.ObjectId, ref: "User" },
        reopenedAt: Date,
        reason: String,
      },
    ],
  },
  { timestamps: true },
);

// At most one daybook can be active at any time
daybookSchema.index(
  { status: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ["OPEN", "CLOSING"] } } },
);

export type DaybookRecord = InferSchemaType<typeof daybookSchema> & { _id: Types.ObjectId };

export const Daybook =
  (mongoose.models.Daybook as Model<InferSchemaType<typeof daybookSchema>>) ??
  model("Daybook", daybookSchema);
