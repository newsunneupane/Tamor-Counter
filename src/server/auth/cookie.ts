import "server-only";
import { cookies } from "next/headers";
import { sessionTtlSeconds } from "./token";

const COOKIE_NAME = "tamor_session";

export async function readSessionCookie() {
  return (await cookies()).get(COOKIE_NAME)?.value;
}

export async function setSessionCookie(token: string) {
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: sessionTtlSeconds(),
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(COOKIE_NAME);
}
