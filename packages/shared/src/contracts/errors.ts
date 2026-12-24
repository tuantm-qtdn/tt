/** Mã lỗi dùng chung giữa engine, API và giao diện (mục 2.4). Không trả chuỗi lỗi tự do. */
export const ERROR_CODES = [
  "DB_UNAVAILABLE",
  "INTERNAL",
  "NOT_FOUND",
  "BAD_REQUEST",
  "UNAUTHORIZED",
  "WRONG_PASSWORD",
  "TOO_MANY_ATTEMPTS",
  "AUTH_NOT_CONFIGURED",
  "PLAYER_EXISTS",
  "PLAYER_NOT_FOUND",
  "NO_SPIRIT_ROOT_REROLLS",
  "SPIRIT_ROOT_LOCKED",
  "RUN_NOT_FOUND",
  "RUN_ALREADY_ACTIVE",
  "ZONE_LOCKED",
  "CHARACTER_LOCKED",
  "NOT_ENOUGH_EXP",
  "NO_BREAKTHROUGH_PILL",
  "DAO_SEED_PENDING",
  "DAO_SEED_NOT_OFFERED",
  "ITEM_NOT_FOUND",
  "ITEM_IN_USE",
  "ITEM_LOCKED",
  "ITEM_EQUIPPED",
  "MAX_ENHANCE",
  "NOT_ENOUGH_CURRENCY",
  "TECHNIQUE_NOT_LEARNED",
  "TECHNIQUE_KNOWN",
  "REALM_TOO_LOW",
  "NO_SCROLL",
  "SLOT_FULL",
  "MAX_LAYER",
  "NOT_ENOUGH_HERBS",
  "NO_FURNACE",
  "NO_PILL",
  "PILL_NOT_USABLE",
  "QUALITY_TOO_LOW",
  "META_LOCKED",
  "META_MAX",
  "META_EXCLUSIVE",
  "MERIDIAN_OPEN",
  "MODE_LOCKED",
  "CHARACTER_UNLOCKED",
  "UNLOCK_NOT_MET",
  "MERIDIAN_LOCKED",
  "NOT_ENOUGH_POINTS",
  "RUN_NOT_ACTIVE",
  "ACHIEVEMENT_NOT_READY",
  "RUN_RESULT_INVALID",
  "NO_REROLLS_LEFT",
  "NO_BANISHES_LEFT",
  "CHOICE_NOT_OFFERED",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ApiError {
  readonly code: ErrorCode;
  readonly message: string;
}

/** Mọi response của API (mục 2.4). */
export type ApiResponse<T> = { ok: true; data: T } | { ok: false; error: ApiError };
