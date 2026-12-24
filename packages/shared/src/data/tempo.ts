/**
 * Tốc độ trận, người chơi tự bật trong trận. Không phải tua nhanh: đồng hồ trận (đợt yêu thú, tinh anh,
 * linh đàn, lúc boss ra) chạy nhanh gấp `rate` và yêu thú đi nhanh hơn, còn chỉ số, hồi chiêu và hồi máu
 * của người chơi vẫn theo giây thật. Phần bù chỉ gỡ lại một phần, nên bậc cao vẫn khó hơn x1.
 * Tới boss (cả tầng boss của tháp) thì về x1 và hết phần bù, để không ai bật lên chỉ để đánh boss.
 */
export interface Tempo {
  readonly rate: number;
  /** Nhân tốc độ đi của yêu thú. */
  readonly monsterSpeed: number;
  /** Phần bù: % sát thương gây ra và % tốc chạy của người chơi. */
  readonly damagePct: number;
  readonly moveSpeedPct: number;
}

export const TEMPOS = [
  { rate: 1, monsterSpeed: 1, damagePct: 0, moveSpeedPct: 0 },
  { rate: 1.5, monsterSpeed: 1.15, damagePct: 15, moveSpeedPct: 5 },
  { rate: 2, monsterSpeed: 1.3, damagePct: 30, moveSpeedPct: 10 },
] as const satisfies readonly Tempo[];

/** Đồng hồ trận chạy nhanh nhất gấp ngần này giây thật; server dùng để kiểm kết quả. */
export const MAX_TEMPO_RATE = Math.max(...TEMPOS.map((t) => t.rate));
