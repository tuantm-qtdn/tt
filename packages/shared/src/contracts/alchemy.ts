import { z } from "zod";
import { ALCHEMY_RULES } from "../data/alchemy.ts";
import { ElementId, Id } from "../data/schema.ts";
import { QualityIdSchema } from "./common.ts";

/** Đan lô đang có. Đúng một lô `active`, mọi mẻ luyện dùng lô đó. */
export const FurnaceView = z.object({
  id: Id,
  level: z.number().int().min(1),
  active: z.boolean(),
});
export type FurnaceView = z.infer<typeof FurnaceView>;

/** POST /alchemy/craft: luyện ngay, nhiều mẻ một lần (mục 1.7). */
export const CraftRequest = z.object({
  recipeId: Id,
  /** Phẩm thảo dược dùng cho từng loại trong đan phương. */
  herbs: z.record(Id, QualityIdSchema),
  times: z.number().int().min(1).max(ALCHEMY_RULES.maxBatch).default(1),
});
export type CraftRequest = z.infer<typeof CraftRequest>;

export const CraftResult = z.object({
  recipeId: Id,
  chance: z.number(),
  pills: z.array(
    z.object({ quality: QualityIdSchema, qty: z.number().int().min(1), pattern: z.boolean() }),
  ),
  succeeded: z.number().int().min(0),
  failed: z.number().int().min(0),
  expGained: z.number().int().min(0),
  levelBefore: z.number().int().min(1),
  levelAfter: z.number().int().min(1),
});
export type CraftResult = z.infer<typeof CraftResult>;

/** POST /herbs/fuse: ghép `times` lần, mỗi lần ALCHEMY_RULES.fuseCount cây cùng phẩm. */
export const FuseHerbRequest = z.object({
  code: Id,
  quality: QualityIdSchema,
  times: z.number().int().min(1).max(999).default(1),
});
export type FuseHerbRequest = z.infer<typeof FuseHerbRequest>;

export const FuseHerbResult = z.object({
  code: Id,
  used: z.number().int().min(1),
  quality: QualityIdSchema,
  qty: z.number().int().min(1),
});
export type FuseHerbResult = z.infer<typeof FuseHerbResult>;

/** POST /pills/use: dùng đan trong kho (tu vi, buff, tẩy tủy, xóa Tâm ma). */
export const UsePillRequest = z.object({
  /** Tu sĩ nhận tu vi hoặc được xóa Tâm ma; buff đan và tẩy tủy thì dùng chung. */
  characterId: Id,
  code: Id,
  quality: QualityIdSchema,
  qty: z.number().int().min(1).max(99).default(1),
});
export type UsePillRequest = z.infer<typeof UsePillRequest>;

export const UsePillResult = z.object({
  kind: z.enum(["cultivation", "buff", "reroot", "cleanse"]),
  used: z.number().int().min(1),
  cultivationExp: z.number().int().min(0).default(0),
  realmAfter: z.number().int().min(0),
  atBottleneck: z.boolean().default(false),
  wastedExp: z.number().int().min(0).default(0),
  toxicity: z.number().int().min(0),
  buff: z
    .object({ code: Id, value: z.number(), runsLeft: z.number().int() })
    .nullable()
    .default(null),
  spiritRoot: z.array(ElementId).nullable().default(null),
});
export type UsePillResult = z.infer<typeof UsePillResult>;
