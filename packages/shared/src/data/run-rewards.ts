import type { QualityId } from "./qualities.ts";

/** Đổi kết quả trận thành phần thưởng lâu dài (mục 1.3, 1.7, 1.8). */
export const RUN_REWARDS = {
  /**
   * TuVi = (perMinute·phút sống + perElite·tinh anh + perBoss·boss) · byTier[cấp giới − 1] ·
   * linh căn · (1 + bonus). Tu vi đan chỉ góp vài %
   * tới chừng 17%, nên chỉ chơi Lịch luyện thì lên hết cảnh giới mất khoảng 280 giờ (bot, tốc độ ×1).
   */
  cultivation: {
    perMinute: 20,
    perElite: 50,
    perBoss: 200,
    byTier: [
      0.6, 0.65, 0.66, 1.12, 2.0, 2.2, 2.6, 3.1, 3.8, 4.4, 4.45, 4.5, 5.3, 5.35, 5.4, 5.45, 5.5,
      5.6, 5.7, 5.8,
    ],
  },
  /** Linh thạch theo số yêu thú, dao động ±spread. */
  spiritStones: { perKill: 0.2, spread: 0.1 },
  /** Chỉ nhận khi thắng (chết hoặc rút lui mất thưởng hoàn thành). */
  completion: { spiritStones: 200, insight: 3 },
  /** Ngộ đạo điểm theo phút sống. */
  insight: { perMinute: 0.2 },
  /**
   * Trang bị rơi từ tinh anh, boss, rương (mục 1.8); chết vẫn giữ. Cấp đồ rơi
   * cao nhất = cấp giới × itemLevelPerTier, cộng itemLevelBonus của độ khó; mỗi món rút ngẫu nhiên
   * trong itemLevelSpread cấp tính từ mức đó trở xuống (dropLevelRange).
   */
  gear: {
    itemLevelPerTier: 5,
    itemLevelSpread: 10,
    eliteChance: 0.5,
    chestChance: 0.5,
    bossDrops: 2,
    /** Trong số món boss rơi, chừng này chắc chắn là món của bộ thuộc giới đó. */
    bossSetDrops: 1,
    /** Tỉ lệ một món rơi ra là món của bộ thuộc giới đó. */
    setChance: 0.3,
    /** Tỉ lệ một món rơi ra mang hệ ngũ hành: phẩm càng cao càng dễ có, tính chung vẫn hiếm. */
    elementChance: {
      pham: 0.05,
      linh: 0.05,
      huyen: 0.08,
      dia: 0.12,
      thien: 0.2,
      tien: 0.3,
      than: 0.3,
    } satisfies Record<QualityId, number>,
    /** Đồ có hệ thì chừng này là hệ của giới, còn lại chia đều bốn hệ kia. */
    zoneElementShare: 0.7,
    /**
     * Trận nào cũng được ít nhất một món cho mỗi ngần này giây đã sống. Người thua ở phút 5 thường
     * chưa hạ được tinh anh nào, không có mức này thì đánh mãi vẫn tay trắng và kẹt lại.
     */
    pitySec: 150,
  },
  /** Bí tịch công pháp (mục 1.6): boss chắc rơi, tinh anh có cơ hội. Phẩm rút như đồ. */
  scrolls: { bossDrops: 1, eliteChance: 0.15 },
  /** Thảo dược (mục 1.7): một cây mỗi `minutesPer` phút sống, mỗi tinh anh một cây, thắng thêm. */
  herbs: { minutesPer: 3, perElite: 1, victoryBonus: 2 },
  /** Thảo dược `source: "boss"` (nguyên liệu đan hỗ trợ độ kiếp): boss chắc rơi, tinh anh có cơ hội. */
  bossHerbs: { bossDrops: 2, eliteChance: 0.15 },
} as const;
