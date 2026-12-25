import type { ItemView } from "./items.ts";
import type { GameState } from "./player.ts";
/** Mã lỗi dùng chung giữa engine, API và giao diện (mục 2.4). Không trả chuỗi lỗi tự do. */
export const ERROR_CODES = [
  "DB_UNAVAILABLE",
  "INTERNAL",
  "NOT_FOUND",
  "BAD_REQUEST",
  "UNAUTHORIZED",
  "WRONG_PASSWORD",
  "TOO_MANY_ATTEMPTS",
  "TOO_MANY_REQUESTS",
  "AUTH_NOT_CONFIGURED",
  "GOOGLE_NOT_CONFIGURED",
  "SAVE_NOT_YOURS",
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
  "NO_SCROLL",
  "SLOT_FULL",
  "MAX_LAYER",
  "BREAK_NOT_READY",
  "NOT_ENOUGH_HERBS",
  "NO_FURNACE",
  "RECIPE_UNKNOWN",
  "FURNACE_MAX",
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
  "OUTFIT_NOT_OWNED",
  "OUTFIT_OWNED",
  "OUTFIT_LOCKED",
  "OUTFIT_NOT_READY",
  "PET_NOT_OWNED",
  "PET_OWNED",
  "PET_MAX",
  "NOT_ENOUGH_COPIES",
  "NO_EGG",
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

/**
 * Lệnh POST gửi kèm header này thì response có luôn dữ liệu mới, client khỏi gọi thêm một vòng tới
 * máy chủ. Giá trị: "state" (GET /state) hoặc "state,items" (thêm GET /inventory).
 */
export const FRESH_HEADER = "x-tt-fresh";
export type Fresh = "state" | "state,items";

/** Mọi response của API (mục 2.4). `state`, `items` chỉ có khi gửi FRESH_HEADER. */
export type ApiResponse<T> =
  { ok: true; data: T; state?: GameState; items?: ItemView[] } | { ok: false; error: ApiError };
