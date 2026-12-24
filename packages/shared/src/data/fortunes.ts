/**
 * Kỳ ngộ giữa trận: thỉnh thoảng có người hoặc hang động hiện gần tu sĩ, bước tới thì trận dừng để
 * chọn đánh đổi. Chỉ trả bằng thứ trong trận (sinh lực, lượt Làm mới, rủi ro) và chỉ cho thứ trong
 * trận. Rương tính vào `maxBonusChests` như rương linh đàn, nên máy chủ kiểm được. Tháp không có.
 */
export const FORTUNE_RULES = {
  /** Mốc đồng hồ trận của lần đầu, và khoảng chờ sau mỗi lần. */
  firstAtSec: 150,
  everySec: 220,
  /** Hiện cách tu sĩ chừng này; không ai tới thì sau `staySec` giây sẽ đi. */
  distance: 240,
  staySec: 45,
  /** Sát giờ boss thì không hiện nữa. */
  quietBeforeBossSec: 60,
  merchant: {
    /** Phần sinh lực đang có phải trả để mở một rương. */
    chestHpCost: 0.35,
    /** Số lượt Làm mới phải trả để hồi đầy sinh lực. */
    healRerolls: 1,
  },
  cave: {
    /** Vào sâu: có ngần này cơ hội được `chests` rương, còn lại mất phần sinh lực đang có. */
    winChance: 0.6,
    chests: 2,
    trapHpCost: 0.5,
    /** Hái thảo dược ở cửa động: hồi phần này của sinh lực tối đa. */
    herbHeal: 0.3,
  },
  duel: {
    withinSec: 40,
    /** Máu đối thủ so với tinh anh đầu tiên của giới, tăng đều từ đầu tới cuối trận. */
    hpFrom: 1,
    hpTo: 9,
    /** Kiếm khí đánh xuống chỗ tu sĩ đang đứng, có vòng báo trước. */
    strikeEverySec: 3.5,
    strikeDelaySec: 1,
    strikeRadius: 55,
    strikeDamage: 1.5,
    /** Thắng: thêm lượt chọn thần thông và tăng sát thương. Thua: giảm sát thương. */
    winPicks: 1,
    winMight: 30,
    loseMight: -20,
    mightSec: 30,
  },
} as const;
