export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const unauthorized = (message = "Please sign in again") =>
  new AppError(401, "UNAUTHORIZED", message);
export const forbidden = (message = "You do not have access to this") =>
  new AppError(403, "FORBIDDEN", message);
export const notFound = (entity: string) => new AppError(404, "NOT_FOUND", `${entity} not found`);
