/** Đổi kết quả trận thành phần thưởng lâu dài (mục 1.3, 1.7, 1.8). */
export const RUN_REWARDS = {
  /**
   * TuVi = (perMinute·phút sống + perElite·tinh anh + perBoss·boss) · byTier[cấp giới − 1] ·
   * linh căn · (1 + bonus). Chọn để sau khi phá đảo một giới chỉ cần đánh thêm chừng bằng số trận đã
   * thua ở đó là mở được giới kế, không phải cày một giới cũ hàng chục trận.
   */
  cultivation: {
    perMinute: 20,
    perElite: 50,
    perBoss: 200,
    byTier: [0.8, 0.9, 1.6, 3, 4.7, 5, 6.3, 8.5, 11, 13.4, 13.5, 13.6, 14.2, 16.2, 19],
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
  gear: {
    itemLevelPerTier: 5,
    eliteChance: 0.5,
    chestChance: 0.5,
    bossDrops: 2,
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
