import { compare, hash } from "bcryptjs";

const COST = 12;

// Compared against when the username is unknown, so response time does not reveal it
const DUMMY_HASH = "$2b$12$C6UzMDM.H6dfI/f/IKcEeO5W0c0v1mQ5pQb8mJr1lqGZ7xF1Yw1Iu";

export const hashPassword = (password: string) => hash(password, COST);

export const verifyPassword = (password: string, passwordHash?: string) =>
  compare(password, passwordHash ?? DUMMY_HASH);
