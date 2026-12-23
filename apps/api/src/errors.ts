import type { ErrorCode } from "@tt/shared";

/** Lỗi nghiệp vụ: route bắt và trả về `{ ok: false, error }` với mã HTTP tương ứng. */
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
