import type { Realm } from "../data/schema.ts";

export interface CultivationGain {
  readonly realmLevel: number;
  /** Tu vi đang tích trong bậc hiện tại, chưa tới expToNext. */
  readonly cultivationExp: number;
  readonly levelsGained: number;
  /** Đang kẹt ở bình cảnh: đủ tu vi nhưng bậc kế cần đột phá (hoặc đã ở bậc cuối). */
  readonly atBottleneck: boolean;
  /** Tu vi bị bỏ vì đã đầy bình cảnh. */
  readonly wasted: number;
}

/**
 * Cộng tu vi và tự lên giai nhỏ (mục 1.3). Dừng ở bậc cần đột phá: tu vi đầy tới expToNext
 * rồi thôi tích, phần dư bỏ đi, để người chơi phải đột phá chứ không dồn tu vi vô hạn.
 */
export function gainCultivation(
  realmLevel: number,
  cultivationExp: number,
  gained: number,
  realms: readonly Realm[],
): CultivationGain {
  if (!Number.isFinite(gained) || gained < 0)
    throw new RangeError(`tu vi nhận ${gained} không hợp lệ`);
  let level = realmLevel;
  let exp = cultivationExp + Math.floor(gained);
  let levelsGained = 0;
  for (;;) {
    const cur = realms[level];
    if (!cur) throw new RangeError(`không có cảnh giới ${level}`);
    const next = realms[level + 1];
    const blocked = !next || next.breakthrough !== null;
    if (blocked) {
      const wasted = Math.max(0, exp - cur.expToNext);
      return {
        realmLevel: level,
        cultivationExp: exp - wasted,
        levelsGained,
        atBottleneck: exp >= cur.expToNext,
        wasted,
      };
    }
    if (exp < cur.expToNext) {
      return {
        realmLevel: level,
        cultivationExp: exp,
        levelsGained,
        atBottleneck: false,
        wasted: 0,
      };
    }
    exp -= cur.expToNext;
    level++;
    levelsGained++;
  }
}
