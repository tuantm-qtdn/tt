import { z } from "zod";
import { Id } from "../data/schema.ts";

export const RunStatus = z.enum(["victory", "dead", "retreat"]);
export type RunStatus = z.infer<typeof RunStatus>;

/** Kết quả client gửi lên ở POST /runs/:id/finish (mục 2.8). */
export const RunResult = z.object({
  status: RunStatus,
  /** Đồng hồ trận: mốc đợt yêu thú đã sống tới. Bật tăng tốc thì chạy nhanh hơn giây thật. */
  survivedSec: z.number().min(0),
  /** Giây thật đã chơi. Client cũ không gửi thì coi như bằng survivedSec. */
  playSec: z.number().min(0).optional(),
  kills: z.number().int().min(0),
  elitesKilled: z.number().int().min(0),
  bossKilled: z.boolean(),
  chestsOpened: z.number().int().min(0),
  level: z.number().int().min(1),
  finalSkills: z.array(z.object({ id: Id, level: z.number().int().min(1) })),
  damageBySkill: z.record(Id, z.number().min(0)),
  /** Số đan hồi máu đã nhặt (Đạo tâm "không nhặt đan"). Client cũ không gửi thì coi như 0. */
  healsPicked: z.number().int().min(0).optional(),
  /** Leo tháp: số tầng đã vượt trong trọng này (0..10). Chế độ khác không gửi. */
  floorsCleared: z.number().int().min(0).max(10).optional(),
  /** Leo tháp: mã các cửa đã chọn, từ cửa vào tầng 2. Client cũ không gửi. */
  doors: z.array(Id).max(8).optional(),
});
export type RunResult = z.infer<typeof RunResult>;

/** Giây thật đã chơi: thưởng theo phút và thành thục tính theo số này, nên tăng tốc không cày lợi hơn. */
export const playSecOf = (r: Pick<RunResult, "survivedSec" | "playSec">): number =>
  r.playSec ?? r.survivedSec;
