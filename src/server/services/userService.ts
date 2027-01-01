import type { CreateUserInput, ListUsersInput, UpdateUserInput } from "@/shared/schemas/user";
import { hashPassword } from "../auth/password";
import { withTransaction } from "../db/transaction";
import { AppError, notFound } from "../http/errors";
import { auditRepository, type Actor } from "../repositories/auditRepository";
import { toSetUnset } from "../repositories/query";
import { userRepository } from "../repositories/userRepository";
import { toUserDto } from "./userMapper";

const ENTITY = "User";

function assertKeepsOwnAccess(actor: Actor, id: string, input: UpdateUserInput) {
  const removesAccess = input.isActive === false || (input.role && input.role !== actor.role);
  if (actor.id === id && removesAccess) {
    throw new AppError(400, "SELF_LOCKOUT", "You cannot deactivate or change your own role");
  }
}

function toUpdateQuery({ password, ...fields }: UpdateUserInput, passwordHash?: string) {
  return {
    ...toSetUnset({ ...fields, passwordHash }),
    ...(passwordHash && { $inc: { sessionVersion: 1 } }),
  };
}

export const userService = {
  async list(query: ListUsersInput) {
    const { items, total } = await userRepository.list(query);
    return { users: items.map(toUserDto), meta: { page: query.page, limit: query.limit, total } };
  },

  async create({ password, email, ...input }: CreateUserInput, actor: Actor) {
    const passwordHash = await hashPassword(password);
    return withTransaction(async (session) => {
      const record = await userRepository.create(
        { ...input, ...(email && { email }), passwordHash, createdBy: actor.id },
        session,
      );
      const user = toUserDto(record);
      await auditRepository.record(
        actor,
        { action: "USER_CREATED", entityType: ENTITY, entityId: user.id, newValues: user },
        session,
      );
      return user;
    });
  },

  async update(id: string, input: UpdateUserInput, actor: Actor) {
    assertKeepsOwnAccess(actor, id, input);
    const passwordHash = input.password ? await hashPassword(input.password) : undefined;

    return withTransaction(async (session) => {
      const before = await userRepository.findById(id, session);
      if (!before) throw notFound(ENTITY);
      const after = await userRepository.update(id, toUpdateQuery(input, passwordHash), session);
      if (!after) throw notFound(ENTITY);

      const user = toUserDto(after);
      await auditRepository.record(
        actor,
        {
          action: passwordHash ? "USER_PASSWORD_CHANGED" : "USER_UPDATED",
          entityType: ENTITY,
          entityId: id,
          previousValues: toUserDto(before),
          newValues: user,
        },
        session,
      );
      return user;
    });
  },
};
