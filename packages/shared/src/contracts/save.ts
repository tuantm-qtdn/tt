import { z } from "zod";

/**
 * Phiên bản định dạng save. Tăng khi đổi cách đóng gói hoặc ý nghĩa dữ liệu; cột mới thêm sau vẫn
 * khôi phục được. Bản 2: mỗi cảnh giới 9 tầng, bản 1 được đổi lúc khôi phục.
 */
export const SAVE_VERSION = 2;
export const SNAPSHOT_KEEP = 14;
/** Bản sao lưu trước khi chơi lại giữ riêng, không bị bản tự động hằng ngày đẩy đi. */
export const RESET_SNAPSHOT_KEEP = 3;
/** Tự sao lưu khi bản gần nhất cũ hơn ngần này. */
export const SNAPSHOT_EVERY_MS = 24 * 3600_000;

/** Các bảng của người chơi được sao lưu. Lịch sử trận và nhật ký không quay lại khi khôi phục. */
export const SAVE_TABLES = [
  "players",
  "currencies",
  "characters",
  "zone_progress",
  "buffs",
  "stacks",
  "items",
  "techniques",
  "meta_upgrades",
  "achievement_claims",
  "spirit_pets",
  "furnaces",
] as const;
export type SaveTable = (typeof SAVE_TABLES)[number];

const Row = z.record(z.string(), z.unknown());

/** Nội dung một bản sao lưu, cũng là file xuất/nhập. */
export const SaveData = z.object({
  format: z.literal("tt-save"),
  version: z.number().int().min(1).max(SAVE_VERSION),
  /** Số migration lúc sao lưu, để biết bản cũ đến từ schema nào. */
  schema: z.number().int().min(0),
  createdAt: z.string(),
  tables: z.object({
    players: z.array(Row).length(1),
    currencies: z.array(Row),
    characters: z.array(Row),
    zone_progress: z.array(Row),
    buffs: z.array(Row),
    stacks: z.array(Row),
    items: z.array(Row),
    techniques: z.array(Row),
    meta_upgrades: z.array(Row),
    /** Bản save trước khi có thành tựu không có bảng này: coi như chưa nhận gì. */
    achievement_claims: z.array(Row).default([]),
    /** Bản save trước khi có linh sủng: chỉ có con tặng sẵn. */
    spirit_pets: z.array(Row).default([]),
    /** Bản save trước khi có đan lô: chưa nâng lô nào. */
    furnaces: z.array(Row).default([]),
  }),
  /** Chỉ có ở bản "before-reset", vì chơi lại xóa cả lịch sử trận và nhật ký. */
  history: z.object({ runs: z.array(Row), event_log: z.array(Row) }).optional(),
});
export type SaveData = z.infer<typeof SaveData>;

export const SnapshotView = z.object({
  id: z.uuid(),
  reason: z.enum(["auto", "manual", "before-restore", "before-import", "before-reset"]),
  createdAt: z.string(),
  bytes: z.number().int().min(0),
});
export type SnapshotView = z.infer<typeof SnapshotView>;
