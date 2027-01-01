import { NextResponse, type NextRequest } from "next/server";
import { z, ZodError } from "zod";
import { objectIdSchema } from "@/shared/schemas/common";
import type { PageMeta } from "@/shared/types";
import { AppError, forbidden, notFound } from "./errors";

export function ok<T>(data: T, init?: { status?: number; meta?: PageMeta }) {
  return NextResponse.json(
    { success: true, data, meta: init?.meta },
    { status: init?.status ?? 200, headers: { "Cache-Control": "no-store" } },
  );
}

function fail(status: number, code: string, message: string, details?: Record<string, string>) {
  return NextResponse.json({ success: false, error: { code, message, details } }, { status });
}

function toErrorResponse(error: unknown) {
  if (error instanceof AppError) return fail(error.status, error.code, error.message);
  if (error instanceof ZodError) {
    const details = Object.fromEntries(error.issues.map((i) => [i.path.join("."), i.message]));
    return fail(400, "VALIDATION_ERROR", error.issues[0].message, details);
  }
  const { code, keyValue } = error as { code?: number; keyValue?: Record<string, unknown> };
  if (code === 11000) {
    const field = Object.keys(keyValue ?? {})[0] ?? "value";
    return fail(409, "DUPLICATE", `That ${field} is already in use`);
  }
  console.error(error);
  return fail(500, "INTERNAL_ERROR", "Something went wrong");
}

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Browsers say where a write came from, so another site cannot post with our cookie. */
export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || READ_METHODS.has(request.method)) return;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!URL.canParse(origin) || new URL(origin).host !== host) {
    throw forbidden("A request from another site was blocked");
  }
}

export function apiHandler<C = unknown>(
  handler: (request: NextRequest, context: C) => Promise<Response>,
) {
  return async (request: NextRequest, context: C) => {
    try {
      assertSameOrigin(request);
      return await handler(request, context);
    } catch (error) {
      return toErrorResponse(error);
    }
  };
}

export async function parseBody<S extends z.ZodType>(request: Request, schema: S) {
  const body = await request.json().catch(() => {
    throw new AppError(400, "INVALID_JSON", "Request body must be JSON");
  });
  return schema.parse(body) as z.output<S>;
}

// Vercel sets x-forwarded-for itself, so clients cannot spoof it there
export const clientIp = (request: Request) =>
  request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";

export const parseQuery = <S extends z.ZodType>(request: NextRequest, schema: S) =>
  schema.parse(Object.fromEntries(request.nextUrl.searchParams)) as z.output<S>;

export function idempotencyFrom(request: NextRequest) {
  const key = z.uuid().safeParse(request.headers.get("idempotency-key"));
  if (!key.success) {
    throw new AppError(400, "IDEMPOTENCY_KEY_REQUIRED", "A valid Idempotency-Key header is required");
  }
  return { key: key.data, route: `${request.method} ${request.nextUrl.pathname}` };
}

export async function parseId(params: Promise<{ id: string }>, entity: string) {
  const id = objectIdSchema.safeParse((await params).id);
  if (!id.success) throw notFound(entity);
  return id.data;
}
