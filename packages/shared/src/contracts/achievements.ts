import { z } from "zod";
import { Id } from "../data/schema.ts";
import { CurrencyCode } from "./common.ts";

/** Tiến độ một thành tựu trong GET /state; mô tả, mốc và thưởng lấy từ ACHIEVEMENTS. */
export const AchievementView = z.object({
  id: Id,
  progress: z.number().int().min(0),
  /** Số bậc đã nhận thưởng, nhận từ bậc đầu trở lên. */
  claimed: z.number().int().min(0),
});
export type AchievementView = z.infer<typeof AchievementView>;

/** POST /achievements/claim: nhận mọi bậc đã đạt của một thành tựu; bỏ trống id là nhận tất cả. */
export const ClaimAchievementsRequest = z.object({ id: Id.optional() });
export type ClaimAchievementsRequest = z.infer<typeof ClaimAchievementsRequest>;

export const ClaimAchievementsResult = z.object({
  claimed: z.array(z.object({ id: Id, from: z.number().int(), to: z.number().int() })),
  reward: z.partialRecord(CurrencyCode, z.number().int().min(0)),
});
export type ClaimAchievementsResult = z.infer<typeof ClaimAchievementsResult>;
