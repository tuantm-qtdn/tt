/** Một đợt trong khuôn 15 phút: giây bắt đầu, giây kết thúc, số yêu thú mỗi giây, nhân máu, nhân sát thương. */
export interface WaveStep {
  readonly from: number;
  readonly to: number;
  readonly perSec: number;
  readonly hp: number;
  readonly dmg: number;
}

/**
 * Nhịp trận dùng chung cho cả 9 giới: áp lực tăng đều theo phút thay vì dồn vào một mốc.
 * Máu tăng nhanh vì sức đánh của người chơi trong trận cũng nhân lên nhiều lần tới phút 15.
 */
export const WAVE_CURVE: readonly [
  WaveStep,
  WaveStep,
  WaveStep,
  WaveStep,
  WaveStep,
  WaveStep,
  WaveStep,
] = [
  { from: 0, to: 60, perSec: 1.2, hp: 1, dmg: 1 },
  { from: 60, to: 180, perSec: 2.4, hp: 1.2, dmg: 1 },
  { from: 180, to: 300, perSec: 3.5, hp: 2, dmg: 1.1 },
  { from: 300, to: 480, perSec: 4.5, hp: 4, dmg: 1.2 },
  { from: 480, to: 660, perSec: 5.5, hp: 8, dmg: 1.4 },
  { from: 660, to: 840, perSec: 6.5, hp: 14, dmg: 1.6 },
  { from: 840, to: 900, perSec: 8, hp: 20, dmg: 1.8 },
];
