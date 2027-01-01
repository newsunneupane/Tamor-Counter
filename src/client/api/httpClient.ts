import type { ApiResponse, PageMeta } from "@/shared/types";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

export interface ApiResult<T> {
  data: T;
  meta?: PageMeta;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  idempotencyKey?: string;
}

async function request<T>(url: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
  const { method = "GET", body, idempotencyKey } = options;
  const response = await fetch(url, {
    method,
    headers: {
      ...(body !== undefined && { "Content-Type": "application/json" }),
      ...(idempotencyKey && { "Idempotency-Key": idempotencyKey }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload: ApiResponse<T> | null = await response.json().catch(() => null);

  if (payload?.success) return { data: payload.data, meta: payload.meta };

  if (response.status === 401 && window.location.pathname !== "/login") {
    window.location.assign("/login");
  }
  throw new ApiError(
    response.status,
    payload?.error.message ?? "Network error. Please try again.",
    payload?.error.code,
  );
}

async function download(url: string, filename: string) {
  const response = await fetch(url);
  if (!response.ok) {
    const payload: ApiResponse<never> | null = await response.json().catch(() => null);
    const message = payload && !payload.success ? payload.error.message : "Download failed";
    throw new ApiError(response.status, message);
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await response.blob());
  link.download = filename;
  link.click();
  // Revoking at once can cancel the download in some browsers
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

export const http = {
  download,
  get: <T>(url: string) => request<T>(url),
  post: <T>(url: string, body?: unknown, idempotencyKey?: string) =>
    request<T>(url, { method: "POST", body, idempotencyKey }),
  patch: <T>(url: string, body: unknown) => request<T>(url, { method: "PATCH", body }),
  delete: <T>(url: string) => request<T>(url, { method: "DELETE" }),
};
