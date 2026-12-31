import { z } from "zod";
import { ElementId, Id } from "../data/schema.ts";
import { AchievementView } from "./achievements.ts";
import { FurnaceView } from "./alchemy.ts";
import { CurrencyCode } from "./common.ts";
import { ActiveRun, BuffView, StackView } from "./runs.ts";
import { PetView } from "./pets.ts";
import { TechniqueView } from "./techniques.ts";
import { EMPTY_WARDROBE, Wardrobe } from "./wardrobe.ts";

export const LoginRequest = z.object({ password: z.string().min(1).max(200) });
export type LoginRequest = z.infer<typeof LoginRequest>;

export const CreatePlayerRequest = z.object({ name: z.string().trim().min(1).max(24) });
export type CreatePlayerRequest = z.infer<typeof CreatePlayerRequest>;

/** POST /reset: xóa tiến trình và nhập đạo lại với đạo hiệu này. */
export const ResetRequest = CreatePlayerRequest;
export type ResetRequest = z.infer<typeof ResetRequest>;

/** Linh căn của một tu sĩ, lưu trong characters.spirit_root. */
export const StoredSpiritRoot = z.object({
  elements: z.array(ElementId).min(1).max(5),
  rerollsLeft: z.number().int().min(0),
});
export type StoredSpiritRoot = z.infer<typeof StoredSpiritRoot>;

/**
 * GET /state (mục 2.4). Tu vi và tiền là số JS thường: tối đa vài triệu, dưới 2^53.
 * `player` là null khi chưa tạo hồ sơ.
 */
export const GameState = z.object({
  player: z
    .object({
      name: z.string(),
      pillToxicity: z.number().int().min(0),
      /** Kinh nghiệm Đan thuật (mục 1.7). */
      alchemyExp: z.number().int().min(0).default(0),
      /** Mã đan phương đang biết, theo thứ tự RECIPES. */
      recipes: z.array(Id).default([]),
      /** Đan lô đang có, theo thứ tự FURNACES. */
      furnaces: z.array(FurnaceView).default([]),
      version: z.number().int().min(0),
      currencies: z.record(CurrencyCode, z.number().min(0)),
      characters: z.array(
        z.object({
          id: Id,
          unlocked: z.boolean(),
          /** Mỗi tu sĩ tu luyện riêng: cảnh giới, tu vi, Đạo chủng và công pháp đang lắp. */
          realmLevel: z.number().int().min(0),
          cultivationExp: z.number().min(0),
          /** Mã Đạo chủng đã chọn, mỗi đại cảnh giới một cái. */
          daoSeeds: z.array(Id).default([]),
          techniques: z.array(Id).default([]),
          masteryExp: z.number().min(0),
          /** Null khi chưa mở khóa. Đã đánh trận thì rerollsLeft là 0. */
          spiritRoot: StoredSpiritRoot.nullable().default(null),
          /** Huyệt đã mở trong Kinh mạch đồ. */
          meridians: z.array(Id).default([]),
          /** Thử thách Đạo tâm đã hoàn thành. */
          daoTam: z.array(Id).default([]),
          /** Ngoại trang: đang mặc, đã nhận, mảnh vũ khí truyền thuyết. */
          wardrobe: Wardrobe.default(EMPTY_WARDROBE),
        }),
      ),
      zones: z.array(
        z.object({
          zoneId: Id,
          mode: Id,
          cleared: z.boolean(),
          bestTimeSec: z.number().int().min(0).nullable(),
          bestKills: z.number().int().min(0),
          /** Leo tháp: số tầng cao nhất đã vượt trong trọng này; chế độ khác là null. */
          bestFloor: z.number().int().min(0).nullable().default(null),
        }),
      ),
      activeRun: ActiveRun.nullable(),
      buffs: z.array(BuffView),
      stacks: z.array(StackView),
      techniques: z.array(TechniqueView).default([]),
      /** Linh sủng đang nuôi; con trùng và trứng nằm trong stacks. */
      pets: z.array(PetView).default([]),
      /** Thành tích tích lũy (điều kiện mở khóa tu sĩ, Kỷ lục). */
      records: z
        .object({
          elitesKilled: z.number().int().min(0),
          wins: z.number().int().min(0),
          crafts: z.number().int().min(0),
          clearedZones: z.array(Id),
          /** Tầng cao nhất đã vượt ở Thông Thiên Tháp, đếm từ chân tháp. */
          towerFloor: z.number().int().min(0).default(0),
        })
        .default({ elitesKilled: 0, wins: 0, crafts: 0, clearedZones: [], towerFloor: 0 }),
      /** Nút Linh mạch đã mua. */
      meta: z
        .array(
          z.object({
            nodeId: Id,
            level: z.number().int().min(1),
            /** Linh thạch đã trả, để Tẩy tủy ghi đúng số hoàn; null là mua theo giá cũ. */
            spent: z.number().int().min(0).nullish(),
          }),
        )
        .default([]),
      /** Tháp đồ đã nâng, chỉ có tác dụng trong Thông Thiên Tháp. */
      towerTree: z.array(z.object({ nodeId: Id, level: z.number().int().min(1) })).default([]),
      /** Hào quang đã nhận, dùng chung cho mọi tu sĩ. */
      auras: z.array(Id).default([]),
      /** Tiến độ và số bậc đã nhận của mọi thành tựu, theo thứ tự ACHIEVEMENTS. */
      achievements: z.array(AchievementView).default([]),
    })
    .nullable(),
});
export type GameState = z.infer<typeof GameState>;

/** GET /records: kỷ lục cá nhân theo giới, chế độ, tu sĩ (mục 2.4). */
export const RecordsView = z.object({
  totals: z.object({
    runs: z.number().int().min(0),
    wins: z.number().int().min(0),
    kills: z.number().int().min(0),
    elitesKilled: z.number().int().min(0),
    playSec: z.number().min(0),
    crafts: z.number().int().min(0),
  }),
  zones: z.array(
    z.object({
      zoneId: Id,
      mode: Id,
      cleared: z.boolean(),
      /** Lịch luyện, Tâm ma: phá đảo nhanh nhất; Vô tận: sống lâu nhất. */
      bestTimeSec: z.number().int().min(0).nullable(),
      bestKills: z.number().int().min(0),
      /** Trận trụ được lâu nhất, thắng hay thua. */
      longestSec: z.number().int().min(0),
      /** Leo tháp: số tầng cao nhất đã vượt trong trọng này; chế độ khác là null. */
      bestFloor: z.number().int().min(0).nullable().default(null),
    }),
  ),
  characters: z.array(
    z.object({
      characterId: Id,
      runs: z.number().int().min(0),
      wins: z.number().int().min(0),
      bestKills: z.number().int().min(0),
      bestLevel: z.number().int().min(0),
      longestSec: z.number().min(0),
      playSec: z.number().min(0),
      /** Giới và độ khó cao nhất đã thắng; chỉ tính Lịch luyện và các bậc độ khó. */
      bestWin: z.object({ zoneId: Id, mode: Id }).nullable(),
      /** Lần hạ boss nhanh nhất, tính từ lúc boss ra. */
      fastestBoss: z.object({ zoneId: Id, mode: Id, sec: z.number().int().min(0) }).nullable(),
    }),
  ),
});
export type RecordsView = z.infer<typeof RecordsView>;
