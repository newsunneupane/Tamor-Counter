import type { LoginInput } from "@/shared/schemas/auth";
import { verifyPassword } from "../auth/password";
import { signSession, verifySession } from "../auth/token";
import { AppError, unauthorized } from "../http/errors";
import { loginAttemptRepository } from "../repositories/loginAttemptRepository";
import { userRepository } from "../repositories/userRepository";
import { toUserDto } from "./userMapper";

const MAX_ATTEMPTS = 5;
// Stops one address trying many usernames; high enough for a shop sharing one connection
const MAX_ADDRESS_ATTEMPTS = 30;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

export const authService = {
  async login({ username, password }: LoginInput, ipAddress: string) {
    const attemptKey = `${ipAddress}:${username}`;
    const [attempts, addressAttempts] = await Promise.all([
      loginAttemptRepository.hit(attemptKey, ATTEMPT_WINDOW_MS),
      loginAttemptRepository.hit(ipAddress, ATTEMPT_WINDOW_MS),
    ]);
    if (attempts > MAX_ATTEMPTS || addressAttempts > MAX_ADDRESS_ATTEMPTS) {
      throw new AppError(429, "TOO_MANY_ATTEMPTS", "Too many attempts. Try again in 15 minutes.");
    }

    const user = await userRepository.findForLogin(username);
    const passwordMatches = await verifyPassword(password, user?.passwordHash);
    if (!user || !passwordMatches || !user.isActive) {
      throw unauthorized("Incorrect username or password");
    }

    const userId = user._id.toString();
    await Promise.all([
      loginAttemptRepository.clear(attemptKey),
      userRepository.touchLastLogin(userId),
    ]);
    const token = await signSession({ userId, version: user.sessionVersion });
    return { token, user: toUserDto(user) };
  },

  async resolveSession(token: string) {
    const claims = await verifySession(token);
    if (!claims) return null;
    const user = await userRepository.findById(claims.userId);
    if (!user?.isActive || user.sessionVersion !== claims.version) return null;
    return toUserDto(user);
  },
};
