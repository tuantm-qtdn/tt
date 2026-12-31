import { z } from "zod";
import { QualityIdSchema } from "./common.ts";
import { PhantomDeed, ShardDrop } from "./wardrobe.ts";
import { AspectId, ElementId, Id, RunStat, SecretEffect, TechniqueProc } from "../data/schema.ts";
import { ItemView } from "./items.ts";
import { RunPet } from "./pets.ts";
import { RunResult } from "./run.ts";

/**
 * Chế độ chơi (mục 1.8c): thuong là Lịch luyện, vo-tan là Thiên kiếp vô tận, ngay là Thử thách ngày,
 * tu-tao là Tự tạo. Tâm ma tới Hỗn Độn là các bậc độ khó của giới (data/difficulties.ts).
 * leo-thap là Thông Thiên Tháp.
 */
export const RunMode = z.enum([
  "thuong",
  "vo-tan",
  "ngay",
  "tu-tao",
  "tam-ma",
  "tuyet-dia",
  "thien-phat",
  "hon-don",
  "leo-thap",
]);
export type RunMode = z.infer<typeof RunMode>;

/** Thứ riêng của một lượt leo tháp: Tháp đồ đã nâng và số trọng đã phá, chụp lúc vào trận. */
export const TowerPerks = z.object({
  /** Tỉ lệ (%) hiện Cửa Phi Thăng và số tầng nó bỏ qua. */
  skipChance: z.number().min(0).max(100),
  skipFloors: z.number().int().min(1).max(9),
  /** Boss tháp vào trận đã mất sẵn ngần này % sinh lực. */
  bossCutPct: z.number().min(0).max(90),
  /** Hồi thêm ngần này % sinh lực khi qua tầng. */
  restPct: z.number().min(0),
  /** Giảm sát thương phải chịu. */
  guardPct: z.number().min(0).max(90),
  /** Thêm % Tháp ấn. */
  sealsPct: z.number().min(0),
  /** Số trọng tính từ chân tháp đã phá trước lượt này. */
  known: z.number().int().min(0),
});
export type TowerPerks = z.infer<typeof TowerPerks>;

/** Quy tắc một trận theo chế độ. Server tính lúc vào trận, client và kiểm tra kết quả dùng chung. */
export const ModeRules = z.object({
  /** Nhân máu, sát thương, tốc độ yêu thú. */
  hpMult: z.number().min(0.25).max(50),
  damageMult: z.number().min(0.25).max(50),
  speedMult: z.number().min(0.25).max(3),
  /** Nhân số yêu thú sinh ra mỗi giây. */
  densityMult: z.number().min(0.25).max(5),
  /** Thời lượng trận; null là thời lượng của giới. */
  durationSec: z.number().int().min(60).max(3600).nullable(),
  /** Không có kết thúc thắng: sống càng lâu càng tốt. */
  endless: z.boolean(),
  /** Nhân thưởng sau trận; 0 là trận luyện tập không thưởng. */
  rewardMult: z.number().min(0).max(5),
  // Các trường dưới có default để trận lưu trước khi có độ khó vẫn đọc được.
  /** Nhân riêng tu vi, thay cho rewardMult; null là theo rewardMult. */
  cultivationMult: z.number().min(0).max(5).nullable().default(null),
  /** Nhân thời gian nghỉ giữa hai đòn của boss; nhỏ hơn 1 là đánh dồn hơn. */
  bossCooldownMult: z.number().min(0.25).max(2).default(1),
  /** Boss từ giới 15 có thêm ngần này hệ. */
  bossExtraElements: z.number().int().min(0).max(1).default(0),
  /** Thêm ngần này con vào mỗi đợt tinh anh. */
  eliteExtra: z.number().int().min(0).max(5).default(0),
  /** Cộng vào Cơ duyên và cấp đồ khi rút phần thưởng. */
  lootLuck: z.number().min(0).max(100).default(0),
  itemLevelBonus: z.number().int().min(0).max(50).default(0),
  /** Trang bị rơi ra thấp nhất là phẩm này. */
  minQuality: QualityIdSchema.default("pham"),
  /** Leo tháp: đi từng tầng từ chân tháp. Có default để loadout cũ vẫn đọc được. */
  tower: z.boolean().default(false),
  /** Null là chế độ khác, hoặc leo tháp chưa nâng gì. */
  perks: TowerPerks.nullable().default(null),
});
export type ModeRules = z.infer<typeof ModeRules>;

/** Tùy chỉnh của chế độ Tự tạo. */
export const CustomRules = z.object({
  hpMult: z.number().min(0.25).max(5).default(1),
  speedMult: z.number().min(0.25).max(3).default(1),
  densityMult: z.number().min(0.25).max(5).default(1),
  durationSec: z.number().int().min(60).max(1800).default(900),
});
export type CustomRules = z.infer<typeof CustomRules>;

export const StartRunRequest = z.object({
  zoneId: Id,
  characterId: Id,
  mode: RunMode.default("thuong"),
  custom: CustomRules.optional(),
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
  startSkills: z.array(z.object({ id: Id, level: z.number().int().min(1) })).default([]),
  favoredElement: ElementId.nullable().default(null),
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
  procs: z
    .array(
      TechniqueProc.extend({ techniqueId: Id, element: ElementId, aspect: AspectId.optional() }),
    )
    .default([]),
  skillBoosts: z
    .array(
      z.object({
        id: Id,
        areaPct: z.number().min(0),
        amount: z.number().int().min(0),
        damagePct: z.number().min(0),
        bossPct: z.number().min(0),
      }),
    )
    .default([]),
  extraRerolls: z.number().int().min(0).default(0),
  extraBanishes: z.number().int().min(0).default(0),
  extraChoices: z.number().int().min(0).default(0),
  startPicks: z.number().int().min(0).default(0),
  bossDamage: z.number().min(0).default(0),
  healPct: z.number().min(0).default(0),
  wardSec: z.number().min(0).default(0),
  stonesPct: z.number().min(0).default(0),
  insightPct: z.number().min(0).default(0),
  extraHerbs: z.number().int().min(0).default(0),
  daoSeeds: z.array(Id).default([]),
  pets: z.array(RunPet).default([]),
  spiritRoot: z.array(ElementId).default([]),
});

export const BuffView = z.object({
  code: Id,
  value: z.number(),
  runsLeft: z.number().int().min(0),
  /** Tâm ma chỉ ám tu sĩ đột phá hỏng; null là buff dùng chung. */
  characterId: Id.nullable().default(null),
  /** Buff tính theo giờ thật thì hết lúc này; null là tính theo số trận (`runsLeft`). */
  expiresAt: z.iso.datetime().nullable().default(null),
});
export type BuffView = z.infer<typeof BuffView>;

/** Buff còn hiệu lực ở thời điểm `now` (ms). */
export const buffActive = (
  b: { runsLeft: number; expiresAt?: string | null | undefined },
  now: number,
): boolean => (b.expiresAt ? Date.parse(b.expiresAt) > now : b.runsLeft > 0);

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
  rules: ModeRules,
});
export type ActiveRun = z.infer<typeof ActiveRun>;

/** GET /daily: Thử thách ngày, cùng ngày luôn cùng seed. */
export const DailyView = z.object({
  date: z.string(),
  seed: z.string(),
  zoneId: Id,
  characterId: Id,
  rules: ModeRules,
  /** Đã hoàn thành hôm nay (thưởng riêng chỉ nhận một lần). */
  completed: z.boolean(),
});
export type DailyView = z.infer<typeof DailyView>;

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
  /** Thưởng một lần khi phá đảo bậc độ khó này ở giới này lần đầu (đã gộp trong rewards). */
  firstClear: z
    .object({ insight: z.number().int().min(0), spiritStones: z.number().int().min(0) })
    .nullable()
    .default(null),
  /** Đan lô boss rơi khi phá đảo giới lần đầu. */
  furnace: Id.nullable().default(null),
  /** Đan phương mới boss rơi, đã học luôn. */
  recipe: Id.nullable().default(null),
  /** Thử thách Đạo tâm vừa hoàn thành trong trận này. */
  daoTam: z
    .array(z.object({ id: Id, name: z.string(), insight: z.number().int().min(0) }))
    .default([]),
  /** Thành thục của các công pháp đã lắp trong trận. */
  techniques: z
    .array(
      z.object({
        techniqueId: Id,
        layerBefore: z.number().int().min(1),
        layerAfter: z.number().int().min(1),
        /** Thanh thuần thục ở tầng 9 vừa đầy trong trận này. */
        full: z.boolean().default(false),
      }),
    )
    .default([]),
  /** Điểm thành thục mỗi công pháp đang lắp nhận được. */
  masteryGain: z.number().int().min(0).default(0),
  /** Mảnh vũ khí truyền thuyết boss rơi. */
  shards: ShardDrop.nullable().default(null),
  /** Pháp tướng vừa tiến thêm một boss. */
  phantoms: z.array(PhantomDeed).default([]),
  /** Leo tháp: tầng tính từ chân tháp, thưởng vượt tầng lần đầu (đã cộng trong rewards), Tháp ấn. */
  tower: z
    .object({
      floor: z.number().int().min(0),
      bestFloor: z.number().int().min(0),
      newFloors: z.number().int().min(0),
      spiritStones: z.number().int().min(0),
      insight: z.number().int().min(0),
      seals: z.number().int().min(0).default(0),
    })
    .nullable()
    .default(null),
  /**
   * Số lần hạ boss liên tiếp chưa ra bí tịch hiếm, tính cả trận này. Chỉ có ở trận hạ boss giới có
   * rơi; trận sau đọc lại từ trận gần nhất có số này.
   */
  rareMisses: z
    .object({ "quang-am": z.number().int().min(0), "hon-don": z.number().int().min(0) })
    .nullable()
    .default(null),
});
export type RunOutcome = z.infer<typeof RunOutcome>;

/**
 * Seed phần thưởng của trận chơi thử (không lưu gì). Trận thật rút thưởng bằng `runs.reward_seed`,
 * chỉ server biết: client biết trước seed thì chọn được kết quả cho đồ đẹp nhất.
 */
export const rewardSeed = (runSeed: string): string => `${runSeed}:rewards`;

const SupportPillSchema = z.object({ code: Id, quality: QualityIdSchema });

export const BreakthroughRequest = z.object({
  characterId: Id,
  /** Phẩm đan muốn dùng; bỏ trống thì dùng viên tốt nhất đang có. */
  pillQuality: QualityIdSchema.optional(),
  /** Đan hỗ trợ uống kèm, mỗi loại tối đa một viên. */
  supports: z
    .array(SupportPillSchema)
    .max(8)
    .refine((l) => new Set(l.map((s) => s.code)).size === l.length, "mỗi loại đan chỉ một viên")
    .default([]),
});
export type BreakthroughRequest = z.infer<typeof BreakthroughRequest>;

/** POST /cultivation/dao-seed: chọn một Đạo chủng còn nợ. */
export const ChooseDaoSeedRequest = z.object({ characterId: Id, seedId: Id });
export type ChooseDaoSeedRequest = z.infer<typeof ChooseDaoSeedRequest>;

export const BreakthroughResult = z.object({
  success: z.boolean(),
  chance: z.number(),
  realmBefore: z.number().int().min(0),
  realmAfter: z.number().int().min(0),
  lostExp: z.number().int().min(0),
  pill: z.object({ code: Id, quality: QualityIdSchema }),
  supports: z.array(SupportPillSchema).default([]),
  /** Thất bại và bị Tâm ma. */
  heartDemon: z.boolean().default(false),
});
export type BreakthroughResult = z.infer<typeof BreakthroughResult>;
