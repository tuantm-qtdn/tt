import { z } from "zod";
import { QualityIdSchema } from "./common.ts";
import { ElementId, Id, RunStat, SecretEffect } from "../data/schema.ts";
import { ItemView } from "./items.ts";
import { RunResult } from "./run.ts";

/** Chế độ chơi (mục 1.8c). Giai đoạn 2 chỉ có trận thường. */
export const RunMode = z.enum(["thuong"]);
export type RunMode = z.infer<typeof RunMode>;

export const StartRunRequest = z.object({
  zoneId: Id,
  characterId: Id,
  mode: RunMode.default("thuong"),
});
export type StartRunRequest = z.infer<typeof StartRunRequest>;

/** Có default để loadout lưu trước T16 (chỉ có máu, công, % sát thương) vẫn đọc được. */
export const PlayerRunStatsSchema = z.object({
  maxHp: z.number().positive(),
  atk: z.number().positive(),
  damagePct: z.number(),
  crit: z.number().default(5),
  critDmg: z.number().default(150),
  dodge: z.number().default(0),
  lifesteal: z.number().default(0),
  mods: z.partialRecord(RunStat, z.number()).default({}),
  extraSkills: z.array(Id).default([]),
  talents: z.array(Id).default([]),
  expPct: z.number().min(0).default(0),
  elementDamage: z.partialRecord(ElementId, z.number()).default({}),
  poolSkills: z.array(Id).default([]),
  secrets: z
    .array(
      z.discriminatedUnion("kind", [
        SecretEffect.options[0],
        SecretEffect.options[1],
        SecretEffect.options[2],
        z.object({ kind: z.literal("passive"), passive: Id, level: z.number().int().min(1) }),
      ]),
    )
    .default([]),
  extraRerolls: z.number().int().min(0).default(0),
  extraBanishes: z.number().int().min(0).default(0),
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
  /** Trang bị rơi, đã vào túi. Trận lưu trước T16 không có. */
  items: z.array(ItemView).default([]),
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
