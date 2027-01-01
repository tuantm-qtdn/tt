/**
 * Đòn chủ động của tinh anh và sức kháng khống chế của tinh anh, boss. Không có những thứ này thì chúng
 * chỉ biết đi bộ tới chạm người: bị chậm, hút, choáng liên tục là đứng chịu chết.
 * Sát thương tính theo số lần sát thương chạm của con ra đòn.
 */
export const ELITE_MOVES = {
  /** Giây trước đòn đầu, và giữa hai đòn. Hai đòn thay phiên nhau. */
  firstSec: 2,
  everySec: 3.2,
  /**
   * Ngoài tháp luôn có bầy yêu thú vây nên đứng yên đã bị phạt sẵn, và tinh anh còn mạnh theo phút:
   * ra đòn thưa hơn, nhẹ hơn.
   */
  outside: { wait: 2.5, damage: 0.55, bossWait: 1.75, bossDamage: 0.67, eliteSpeed: 0.5 },
  /** Chỉ ra đòn khi người chơi trong tầm này. */
  range: 380,
  /** Giáng đòn xuống chỗ người chơi đang đứng. */
  strike: { radius: 50, warnSec: 0.95, damage: 1.5 },
  /** Lao thẳng tới chỗ người chơi vừa đứng, quá thêm `over` pixel. */
  charge: { warnSec: 0.75, sec: 0.38, over: 50, damage: 1.8 },
  /** Boss lao tới khi người chơi đứng xa hơn `far`, cách nhau ít nhất `everySec` giây. */
  bossCharge: { far: 150, everySec: 8, warnSec: 0.9, sec: 0.45, damage: 1.5 },
  /** Kháng khống chế. Đang ra đòn thì không bị choáng, chậm, hút hay đẩy lùi. */
  resist: {
    /** Tinh anh chỉ choáng ngần này phần thời gian, xong thì miễn choáng `stunGuardSec` giây. */
    stun: 0.5,
    stunGuardSec: 4,
    /** Dù dính bao nhiêu nguồn chậm, tốc độ không xuống dưới mức này. */
    eliteSpeed: 0.65,
    bossSpeed: 0.75,
    /** Xoáy hút tinh anh chỉ bằng ngần này phần yêu thú thường. */
    pull: 0.15,
  },
} as const;
