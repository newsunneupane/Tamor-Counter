import { jwtVerify, SignJWT } from "jose";
import { env } from "../config/env";

export interface SessionClaims {
  userId: string;
  version: number;
}

const secret = () => new TextEncoder().encode(env().JWT_SECRET);

export const sessionTtlSeconds = () => Math.round(env().SESSION_TTL_HOURS * 3600);

export function signSession({ userId, version }: SessionClaims) {
  return new SignJWT({ version })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${sessionTtlSeconds()}s`)
    .sign(secret());
}

export async function verifySession(token: string): Promise<SessionClaims | null> {
  const key = secret();
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    return { userId: payload.sub!, version: payload.version as number };
  } catch {
    return null;
  }
}
