import { z } from "zod";
import { QUALITIES, type QualityId } from "../data/qualities.ts";
import { Id } from "../data/schema.ts";
import { RunResult } from "./run.ts";

export const QualityIdSchema = z.enum(QUALITIES.map((q) => q.id) as [QualityId, ...QualityId[]]);

/** Chế độ chơi (mục 1.8c). Giai đoạn 2 chỉ có trận thường. */
export const RunMode = z.enum(["thuong"]);
export type RunMode = z.infer<typeof RunMode>;

export const StartRunRequest = z.object({
  zoneId: Id,
  characterId: Id,
  mode: RunMode.default("thuong"),
});
export type StartRunRequest = z.infer<typeof StartRunRequest>;

export const PlayerRunStatsSchema = z.object({
  maxHp: z.number().positive(),
  atk: z.number().positive(),
  damagePct: z.number(),
});

export const BuffView = z.object({
  code: Id,
  value: z.number(),
  runsLeft: z.number().int().min(0),
});
export type BuffView = z.infer<typeof BuffView>;

export const StackView = z.object({
  code: Id,
  quality: QualityIdSchema,
  qty: z.number().int().min(0),
});
export type StackView = z.infer<typeof StackView>;

/** Trận đang chơi, có trong POST /runs và GET /state để mở lại app thì chơi tiếp. */
export const ActiveRun = z.object({
  id: z.uuid(),
  zoneId: Id,
  characterId: Id,
  mode: RunMode,
  seed: z.string().min(1),
  startedAt: z.string(),
  /** Chỉ số server tính lúc vào trận, kể cả buff đã dùng cho trận này. */
  stats: PlayerRunStatsSchema,
  buffs: z.array(z.object({ code: Id, value: z.number() })),
});
export type ActiveRun = z.infer<typeof ActiveRun>;

export const FinishRunRequest = z.object({ result: RunResult });
export type FinishRunRequest = z.infer<typeof FinishRunRequest>;

/** Bỏ trận: gửi kèm kết quả tới phút đã lưu nếu có, tính như rút lui; không gửi thì không thưởng. */
export const AbandonRunRequest = z.object({ result: RunResult.optional() });
export type AbandonRunRequest = z.infer<typeof AbandonRunRequest>;

export const RunRewardsView = z.object({
  cultivationExp: z.number().int().min(0),
  spiritStones: z.number().int().min(0),
  insight: z.number().int().min(0),
});

/** Kết quả POST /runs/:id/finish và /abandon. Gửi lại lần nữa trả đúng phần thưởng cũ. */
export const RunOutcome = z.object({
  runId: z.uuid(),
  status: z.enum(["victory", "dead", "retreat", "abandoned"]),
  rewards: RunRewardsView,
  realmBefore: z.number().int().min(0),
  realmAfter: z.number().int().min(0),
  levelsGained: z.number().int().min(0),
  atBottleneck: z.boolean(),
  wastedExp: z.number().int().min(0),
  /** Đan, nguyên liệu nhận được. */
  stacks: z.array(StackView),
});
export type RunOutcome = z.infer<typeof RunOutcome>;

/** Seed phần thưởng suy ra từ seed trận; client dùng cùng hàm để tính thử ở màn tổng kết. */
export const rewardSeed = (runSeed: string): string => `${runSeed}:rewards`;

export const BreakthroughRequest = z.object({
  /** Phẩm đan muốn dùng; bỏ trống thì dùng viên tốt nhất đang có. */
  pillQuality: QualityIdSchema.optional(),
});
export type BreakthroughRequest = z.infer<typeof BreakthroughRequest>;

export const BreakthroughResult = z.object({
  success: z.boolean(),
  chance: z.number(),
  realmBefore: z.number().int().min(0),
  realmAfter: z.number().int().min(0),
  lostExp: z.number().int().min(0),
  pill: z.object({ code: Id, quality: QualityIdSchema }),
});
export type BreakthroughResult = z.infer<typeof BreakthroughResult>;
