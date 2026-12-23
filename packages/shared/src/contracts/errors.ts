/** Mã lỗi dùng chung giữa engine, API và giao diện (mục 2.4). Không trả chuỗi lỗi tự do. */
export const ERROR_CODES = [
  "DB_UNAVAILABLE",
  "RUN_NOT_ACTIVE",
  "RUN_RESULT_INVALID",
  "NO_REROLLS_LEFT",
  "NO_BANISHES_LEFT",
  "CHOICE_NOT_OFFERED",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];
