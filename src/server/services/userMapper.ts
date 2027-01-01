import type { UserDto } from "@/shared/types";
import type { UserRecord } from "../db/models/user";

export function toUserDto(user: UserRecord): UserDto {
  const { canRecordExpenses, maxExpenseLimitPaisa, canRecordBankExpenses } = user.permissions;
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    username: user.username,
    email: user.email ?? null,
    role: user.role,
    permissions: {
      canRecordExpenses,
      maxExpenseLimitPaisa: maxExpenseLimitPaisa ?? null,
      canRecordBankExpenses,
    },
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}
