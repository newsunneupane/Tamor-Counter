import type { ClientSession, Types } from "mongoose";
import type { Role } from "@/shared/constants";
import { dayBounds } from "@/shared/date";
import type { ListAuditInput } from "@/shared/schemas/audit";
import { connectDb } from "../db/connection";
import { AuditLog } from "../db/models/auditLog";
import "../db/models/user";
import { skipFor } from "./query";

export interface AuditRow {
  _id: Types.ObjectId;
  createdAt: Date;
  userId: { fullName: string } | null;
  userRole: Role;
  action: string;
  entityType: string;
  reason?: string;
  ipAddress?: string;
  previousValues?: unknown;
  newValues?: unknown;
}

export interface Actor {
  id: string;
  role: Role;
  ipAddress: string;
}

export interface AuditEntry {
  action: string;
  entityType: string;
  entityId: string;
  previousValues?: unknown;
  newValues?: unknown;
  reason?: string;
}

export const auditRepository = {
  async record(actor: Actor, entry: AuditEntry, session: ClientSession) {
    const { id: userId, role: userRole, ipAddress } = actor;
    await AuditLog.create([{ ...entry, userId, userRole, ipAddress }], { session });
  },

  async list({ startDate, endDate, entityType, userId, ...page }: ListAuditInput) {
    await connectDb();
    const createdAt = {
      ...(startDate && { $gte: dayBounds(startDate, startDate).from }),
      ...(endDate && { $lte: dayBounds(endDate, endDate).to }),
    };
    const filter = {
      ...((startDate || endDate) && { createdAt }),
      ...(entityType && { entityType }),
      ...(userId && { userId }),
    };
    const [items, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skipFor(page))
        .limit(page.limit)
        .populate("userId", "fullName")
        .lean<AuditRow[]>(),
      AuditLog.countDocuments(filter),
    ]);
    return { items, total };
  },
};
