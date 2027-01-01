import { z } from "zod";
import { AUDIT_ENTITIES } from "../audit";
import { objectIdSchema, pageSchema } from "./common";

const date = z.iso.date("Use a valid date");

export const listAuditSchema = pageSchema.extend({
  startDate: date.optional(),
  endDate: date.optional(),
  entityType: z.enum(AUDIT_ENTITIES).optional(),
  userId: objectIdSchema.optional(),
});

export type ListAuditInput = z.infer<typeof listAuditSchema>;
