/** Đổi kết quả trận thành phần thưởng lâu dài (mục 1.3, 1.7, 1.8). */
export const RUN_REWARDS = {
  /**
   * TuVi = (perMinute·phút sống + perElite·tinh anh + perBoss·boss) · byTier[cấp giới − 1] ·
   * linh căn · (1 + bonus). Chọn để số trận mỗi đại cảnh giới tăng đều, từ khoảng 13 trận ở Luyện Khí
   * tới gần 60 trận ở Đại Thừa (chỉ tính Lịch luyện; độ khó cao thưởng nhiều hơn nên nhanh hơn).
   */
  cultivation: {
    perMinute: 10,
    perElite: 50,
    perBoss: 300,
    byTier: [1, 1.3, 1.9, 3.2, 5.3, 8.8, 14.4, 24, 27],
  },
  /** Linh thạch theo số yêu thú, dao động ±spread. */
  spiritStones: { perKill: 0.2, spread: 0.1 },
  /** Chỉ nhận khi thắng (chết hoặc rút lui mất thưởng hoàn thành). */
  completion: { spiritStones: 200, insight: 3 },
  /** Ngộ đạo điểm theo phút sống. */
  insight: { perMinute: 0.2 },
  /**
   * Trang bị rơi từ tinh anh, boss, rương (mục 1.8); chết vẫn giữ. Cấp đồ = cấp giới × itemLevelPerTier.
   */
  gear: { itemLevelPerTier: 5, eliteChance: 0.5, chestChance: 0.5, bossDrops: 2 },
  /** Bí tịch công pháp (mục 1.6): boss chắc rơi, tinh anh có cơ hội. Phẩm rút như đồ. */
  scrolls: { bossDrops: 1, eliteChance: 0.15 },
  /** Thảo dược (mục 1.7): một cây mỗi `minutesPer` phút sống, mỗi tinh anh một cây, thắng thêm. */
  herbs: { minutesPer: 3, perElite: 1, victoryBonus: 2 },
} as const;
