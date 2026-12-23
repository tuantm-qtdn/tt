import type { ApiResponse, ErrorCode } from "@tt/shared";

/** Lỗi từ API (có mã) hoặc mất mạng (code = "NETWORK"). */
export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode | "NETWORK",
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Gọi /api/v1. Cookie phiên đi kèm vì web và API cùng địa chỉ. */
export async function api<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? {} : { "content-type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError("NETWORK", "Không kết nối được máy chủ", 0);
  }
  let json: ApiResponse<T>;
  try {
    json = (await res.json()) as ApiResponse<T>;
  } catch {
    throw new ApiError("NETWORK", `Máy chủ trả lỗi ${res.status}`, res.status);
  }
  if (!json.ok) throw new ApiError(json.error.code, json.error.message, res.status);
  return json.data;
}
