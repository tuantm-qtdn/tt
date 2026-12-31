import type { EliteTrait } from "./schema.ts";

interface TowerBossSpec {
  readonly hpMult: number;
  readonly damageMult: number;
  readonly cooldownMult: number;
  readonly traits: readonly EliteTrait[];
  /** Yêu thú thường ra cùng boss. */
  readonly escorts: number;
}

/** Luật của một cửa, áp cho đúng tầng sau cửa. */
interface TowerDoorLaw {
  /** Nhân số yêu thú thường. */
  readonly count?: number;
  /** Nhân số yêu thú ra mỗi giây. */
  readonly rate?: number;
  /** Nhân sát thương của mọi yêu thú, kể cả boss. */
  readonly damage?: number;
  /** Nhân tốc độ yêu thú thường. */
  readonly speed?: number;
  /** Thêm ngần này tinh anh. */
  readonly elites?: number;
  /** Yêu thú thường có khiên. */
  readonly shield?: boolean;
  /** Không hồi máu bằng bất cứ cách nào tới khi qua tầng. */
  readonly noHeal?: boolean;
  /** Sét đánh xuống chỗ đang đứng, có vòng báo trước. */
  readonly storm?: boolean;
  /** Quá ngần này giây thì qua tầng không có thưởng. */
  readonly withinSec?: number;
}

/** Thưởng khi qua tầng. Phần trăm giữ tới hết lượt leo, cộng dồn tới `TOWER.giftCap`. */
interface TowerDoorGift {
  readonly might?: number;
  readonly maxHp?: number;
  readonly cooldown?: number;
  readonly area?: number;
  readonly healPct?: number;
  /** Lượt chọn thần thông. */
  readonly picks?: number;
}
type TowerGiftStat = "might" | "maxHp" | "cooldown" | "area";

export interface TowerDoor {
  readonly id: string;
  readonly name: string;
  /** Khó gì, được gì: hiện trên bảng chọn cửa. */
  readonly rule: string;
  readonly reward: string;
  /** Dùng được ở tầng có boss. */
  readonly boss: boolean;
  readonly law: TowerDoorLaw;
  readonly gift: TowerDoorGift;
  /** Cửa Phi Thăng: bay thẳng tới tầng này, tính từ chân tháp. */
  readonly to?: number;
}

/** Các cửa giữa hai tầng tháp. Chỉ đổi thứ trong trận, không đổi thưởng lâu dài. */
export const TOWER_DOORS: readonly TowerDoor[] = [
  {
    id: "tinh-anh",
    name: "Cửa Tinh Anh",
    rule: "Thêm 3 tinh anh, yêu thú thường còn một nửa.",
    reward: "Mỗi tinh anh rơi một rương.",
    boss: false,
    law: { count: 0.5, elites: 3 },
    gift: {},
  },
  {
    id: "cam-hoi",
    name: "Cửa Cấm Hồi",
    rule: "Không hồi máu được bằng cách nào ở tầng này.",
    reward: "Thêm 1 lượt chọn thần thông.",
    boss: true,
    law: { noHeal: true },
    gift: { picks: 1 },
  },
  {
    id: "toc-chien",
    name: "Cửa Tốc Chiến",
    rule: "Yêu thú nhanh hơn 15%. Quá 40 giây thì mất thưởng.",
    reward: "Sát thương +8% tới hết lượt.",
    boss: false,
    law: { speed: 1.15, withinSec: 40 },
    gift: { might: 8 },
  },
  {
    id: "bay-dan",
    name: "Cửa Bầy Đàn",
    rule: "Yêu thú đông hơn 60%, ra dồn dập hơn.",
    reward: "Nhiều linh khí hơn, qua tầng hồi 40% sinh lực.",
    boss: false,
    law: { count: 1.6, rate: 1.6 },
    gift: { healPct: 40 },
  },
  {
    id: "cuong-no",
    name: "Cửa Cuồng Nộ",
    rule: "Yêu thú và boss đánh đau hơn 40%.",
    reward: "Sinh lực tối đa +8% tới hết lượt.",
    boss: true,
    law: { damage: 1.4 },
    gift: { maxHp: 8 },
  },
  {
    id: "thiet-giap",
    name: "Cửa Thiết Giáp",
    rule: "Mọi yêu thú thường đều có khiên.",
    reward: "Thần thông hồi nhanh hơn 3% tới hết lượt.",
    boss: true,
    law: { shield: true },
    gift: { cooldown: 3 },
  },
  {
    id: "loi-tran",
    name: "Cửa Lôi Trận",
    rule: "Sét liên tục đánh xuống chỗ bạn đứng, có vòng báo trước.",
    reward: "Phạm vi thần thông +6% tới hết lượt.",
    boss: true,
    law: { storm: true },
    gift: { area: 6 },
  },
];

/** Mã cửa nhảy tầng; nội dung cửa tùy tầng, xem towerDoors. */
export const SKIP_DOOR = "phi-thang";

/**
 * Thông Thiên Tháp: 20 trọng ứng với 20 giới theo cấp, mỗi trọng 10 tầng. Lượt nào cũng leo từ tầng 1,
 * hết trọng thì sang luôn trọng kế. Diệt hết yêu thú mới lên tầng; tầng 5 mỗi trọng có boss, tầng 10
 * có boss tinh anh. Mọi số ở đây là hệ số nhân lên yêu thú của giới.
 */
export const TOWER = {
  floors: 10,
  bossFloor: 5,
  /** Trần thời gian một lượt leo; quá thêm giờ đánh boss thì tính là rút lui. */
  maxSec: 5400,
  /** Nghỉ giữa hai tầng: linh khí bay về, hồi máu. */
  breakSec: 1.6,
  /** Bay lên tầng kế: màn trận chạy hoạt ảnh, giữa chừng thì đổi sang phòng mới. */
  riseSec: 1.3,
  healPct: 10,
  bossHealPct: 40,
  /** Phòng kín: bán kính tường quanh tâm (0, 0). */
  roomRadius: 400,
  /** Số cửa để chọn trước mỗi tầng từ tầng 2 tới `lastDoorFloor`; tầng 10 chỉ có boss, không có cửa. */
  doors: 3,
  lastDoorFloor: 9,
  /**
   * Trọng đã phá ở lượt trước thì qua nhanh: yêu thú còn ngần này phần (linh khí mỗi con bù lại đủ)
   * và chỉ còn cửa ở các tầng này.
   */
  known: { count: 0.5, doorFloors: [3, 7] as readonly number[] },
  /** Còn ít hơn `below` yêu thú thì đám kế ra nhanh gấp `mult`, để người mạnh không phải đứng chờ. */
  rush: { below: 6, mult: 3 },
  /**
   * Đánh một tầng quá `afterSec` giây thì cứ `everySec` giây yêu thú đánh đau thêm một lần sát thương gốc và nhanh thêm,
   * để trận không kẹt mãi ở tầng vừa không thua vừa không qua nổi.
   */
  rage: { afterSec: 120, everySec: 20, speed: 0.15, maxSpeed: 2.2 },
  /** Cửa Phi Thăng: tỉ lệ (%) hiện ra và số tầng bỏ qua khi chưa nâng gì. Không nhảy qua tầng 10. */
  skip: { chance: 15, floors: 2 },
  /** Trần cộng dồn của thưởng cửa (%). */
  giftCap: { might: 200, maxHp: 200, cooldown: 24, area: 60 } as Record<TowerGiftStat, number>,
  /** Tháp ấn nhận khi qua tầng; mỗi trọng cao hơn thêm `perStage` phần. */
  seals: { guard: 1, boss: 3, eliteBoss: 8, perStage: 0.25 },
  storm: { everySec: 2.2, radius: 58, delaySec: 1, damage: 0.14 },
  count: { base: 50, perFloor: 13 },
  perSec: { base: 5, perFloor: 0.65 },
  /** Tinh anh ở mỗi tầng, ngoài phân thân boss tầng 5. */
  elites: [0, 0, 1, 1, 1, 1, 1, 2, 2, 3],
  /**
   * Thưởng lâu dài chỉ tính tối đa ngần này tinh anh và rương, ngang một trận Lịch luyện: tháp
   * nhiều tinh anh cho khó, không phải để cày nhanh hơn.
   */
  rewardElites: 6,
  rewardChests: 7,
  /** Linh thạch theo yêu thú chỉ tính tối đa ngần này con mỗi phút, ngang nhịp Lịch luyện. */
  rewardKillsPerMin: 270,
  hpPerFloor: 0.2,
  eliteHpPerFloor: 0.2,
  damagePerFloor: 0.06,
  /**
   * Từ trọng 2 người chơi đã có đồ, công pháp, Linh mạch nên yêu thú tháp trâu hơn giới
   * cùng cấp một chút, bù lại đánh nhẹ hơn vì không có lúc nghỉ giữa các tầng.
   * Trọng 1 dành cho người mới nên yêu thú yếu hơn, ít hơn, ra thưa hơn và tinh anh chỉ có từ tầng `eliteFrom`.
   */
  upperStages: { hpMult: 4, damageMult: 1.4, count: 1, rate: 1, eliteFrom: 1 },
  firstStage: { hpMult: 0.7, damageMult: 0.55, count: 0.75, rate: 0.45, eliteFrom: 5 },
  /** Loại yêu thú mỗi tầng, theo thứ tự yếu tới mạnh của giới (0..4). */
  mixes: [
    [0, 1],
    [0, 1, 2],
    [1, 2],
    [1, 2, 3],
    [0, 1],
    [2, 3],
    [2, 3, 4],
    [0, 3, 4],
    [3, 4],
    [0, 1],
  ],
  boss: {
    hpMult: 0.12,
    damageMult: 0.7,
    cooldownMult: 1,
    traits: [],
    escorts: 30,
  } as TowerBossSpec,
  eliteBoss: {
    hpMult: 0.5,
    damageMult: 1.2,
    cooldownMult: 0.85,
    traits: ["shield"],
    escorts: 40,
  } as TowerBossSpec,
  guardTraits: ["shield"] as readonly EliteTrait[],
  /** Thưởng vượt tầng lần đầu; linh thạch nhân cấp giới. */
  firstClear: {
    normal: { spiritStones: 30, insight: 0 },
    boss: { spiritStones: 120, insight: 2 },
    eliteBoss: { spiritStones: 300, insight: 5 },
  },
} as const;
