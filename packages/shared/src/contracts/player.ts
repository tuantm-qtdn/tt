import { z } from "zod";
import { ElementId, Id } from "../data/schema.ts";
import { ActiveRun, BuffView, StackView } from "./runs.ts";
import { TechniqueView } from "./techniques.ts";

export const LoginRequest = z.object({ password: z.string().min(1).max(200) });
export type LoginRequest = z.infer<typeof LoginRequest>;

export const CreatePlayerRequest = z.object({ name: z.string().trim().min(1).max(24) });
export type CreatePlayerRequest = z.infer<typeof CreatePlayerRequest>;

/** Linh căn lưu trong players.spirit_root. */
export const StoredSpiritRoot = z.object({
  elements: z.array(ElementId).min(1).max(5),
  rerollsLeft: z.number().int().min(0),
});
export type StoredSpiritRoot = z.infer<typeof StoredSpiritRoot>;

export const CurrencyCode = z.enum(["linh-thach", "ngo-dao", "tinh-thiet"]);
export type CurrencyCode = z.infer<typeof CurrencyCode>;

/**
 * GET /state (mục 2.4). Tu vi và tiền là số JS thường: tối đa vài triệu, dưới 2^53.
 * `player` là null khi chưa tạo hồ sơ.
 */
export const GameState = z.object({
  player: z
    .object({
      name: z.string(),
      realmLevel: z.number().int().min(0),
      cultivationExp: z.number().min(0),
      spiritRoot: StoredSpiritRoot,
      pillToxicity: z.number().int().min(0),
      /** Kinh nghiệm Đan thuật (mục 1.7). */
      alchemyExp: z.number().int().min(0).default(0),
      version: z.number().int().min(0),
      currencies: z.record(CurrencyCode, z.number().min(0)),
      characters: z.array(
        z.object({
          id: Id,
          unlocked: z.boolean(),
          masteryExp: z.number().min(0),
          /** Huyệt đã mở trong Kinh mạch đồ. */
          meridians: z.array(Id).default([]),
        }),
      ),
      zones: z.array(
        z.object({
          zoneId: Id,
          mode: Id,
          cleared: z.boolean(),
          bestTimeSec: z.number().int().min(0).nullable(),
          bestKills: z.number().int().min(0),
        }),
      ),
      activeRun: ActiveRun.nullable(),
      buffs: z.array(BuffView),
      stacks: z.array(StackView),
      techniques: z.array(TechniqueView).default([]),
      /** Thành tích tích lũy (điều kiện mở khóa tu sĩ, Kỷ lục). */
      records: z
        .object({
          elitesKilled: z.number().int().min(0),
          wins: z.number().int().min(0),
          crafts: z.number().int().min(0),
          clearedZones: z.array(Id),
        })
        .default({ elitesKilled: 0, wins: 0, crafts: 0, clearedZones: [] }),
      /** Nút Linh mạch đã mua. */
      meta: z.array(z.object({ nodeId: Id, level: z.number().int().min(1) })).default([]),
    })
    .nullable(),
});
export type GameState = z.infer<typeof GameState>;
