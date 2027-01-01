import mongoose, { model, Schema, type InferSchemaType, type Model } from "mongoose";
import { ROLES } from "@/shared/constants";

const auditLogSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    userRole: { type: String, enum: ROLES, required: true },
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: { type: Schema.Types.ObjectId, required: true },
    previousValues: Schema.Types.Mixed,
    newValues: Schema.Types.Mixed,
    reason: String,
    ipAddress: String,
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "audit_logs" },
);

// The trail is append only, whatever code tries
const refuseChange = () => {
  throw new Error("Audit logs cannot be changed or deleted");
};
auditLogSchema.pre(
  [
    "updateOne",
    "updateMany",
    "replaceOne",
    "deleteOne",
    "deleteMany",
    "findOneAndUpdate",
    "findOneAndReplace",
    "findOneAndDelete",
  ],
  refuseChange,
);
auditLogSchema.pre("save", function () {
  if (!this.isNew) refuseChange();
});

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1 });
auditLogSchema.index({ userId: 1, createdAt: -1 });

export const AuditLog =
  (mongoose.models.AuditLog as Model<InferSchemaType<typeof auditLogSchema>>) ??
  model("AuditLog", auditLogSchema);
