import { z } from "zod";

/** Zod schema cho mọi file dữ liệu game. Dữ liệu sai thì test đỏ, không đợi tới lúc chơi. */

export const Id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "id dạng kebab-case không dấu");

export const ElementId = z.enum(["kim", "moc", "thuy", "hoa", "tho"]);
export type ElementId = z.infer<typeof ElementId>;

/**
 * Hệ ngoài ngũ hành. Thứ mang hệ này vẫn giữ `element` làm hệ gốc cho linh căn, linh mạch, đồ có hệ
 * và đan lô; chỉ khắc chế trong trận và chữ hiện ra là theo `aspect`.
 */
export const AspectId = z.enum(["quang", "am", "hon-don"]);
export type AspectId = z.infer<typeof AspectId>;
/** Nhóm bí tịch vô cùng hiếm: Quang và Ám chung một nhóm, Hỗn Độn một nhóm. */
export const RareScroll = z.enum(["quang-am", "hon-don"]);
export type RareScroll = z.infer<typeof RareScroll>;
/** Hệ dùng khi xét khắc chế. */
export type CombatElement = ElementId | AspectId;

/** Kiểu đòn trong trận (T08 viết một hệ thống cho mỗi kiểu). */
export const SkillKind = z.enum([
  "homing", // phi kiếm đuổi mục tiêu
  "explosion", // vùng nổ tại mục tiêu, có thể đọng lại theo duration
  "aura", // hào quang hoặc đòn quanh người
  "lightning", // sét đánh ngẫu nhiên
  "arc", // ném theo vòng cung, nổ khi chạm đất
  "summon", // triệu hồi đánh theo
  "cone", // quạt trước mặt; area là tầm với, amount là số hướng, có duration thì phun liên tục
  "beam", // dải thẳng từ người ra; area là chiều dài, xuyên hết
  "chain", // tia nhảy từ con này sang con khác; amount là số lần nhảy, area là tầm nhảy
  "vortex", // xoáy đọng lại, hút yêu thú vào tâm
]);
export type SkillKind = z.infer<typeof SkillKind>;

export const SkillStats = z.object({
  /** Hệ số nhân với ATK. */
  damage: z.number().positive(),
  /** Giây giữa hai lần ra chiêu. */
  cooldown: z.number().positive(),
  /** Số đạn, số kiếm, số tia sét, số linh thú. */
  amount: z.number().int().min(1),
  /** Bán kính vùng ảnh hưởng, pixel. */
  area: z.number().positive(),
  /** Tốc độ đạn, pixel mỗi giây (0 với đòn không bay). */
  speed: z.number().min(0),
  /** Giây đòn tồn tại hoặc vùng đọng lại. */
  duration: z.number().min(0),
  /** Số yêu thú đòn xuyên qua trước khi biến mất. */
  pierce: z.number().int().min(1),
});
export type SkillStats = z.infer<typeof SkillStats>;

/** Mức thay đổi khi lên cấp; được âm (vd giảm hồi chiêu), kết quả cộng dồn phải hợp lệ theo SkillStats. */
export const SkillStatsDelta = z
  .object({
    damage: z.number(),
    cooldown: z.number(),
    amount: z.number().int(),
    area: z.number(),
    speed: z.number(),
    duration: z.number(),
    pierce: z.number().int(),
  })
  .partial();
export type SkillStatsDelta = z.infer<typeof SkillStatsDelta>;

/** Hiệu ứng kèm khi đòn trúng. Boss không bị choáng, bị chậm một nửa. */
export const SkillRider = z.discriminatedUnion("kind", [
  /** Chậm đi pct % trong sec giây; đòn mạnh hơn đè lên, không cộng dồn. */
  z.object({
    kind: z.literal("slow"),
    pct: z.number().positive().max(80),
    sec: z.number().positive(),
  }),
  z.object({
    kind: z.literal("stun"),
    chance: z.number().positive().max(100),
    sec: z.number().positive(),
  }),
  /** Cháy hoặc trúng độc: thêm pct % sát thương của đòn, trải đều trong sec giây. */
  z.object({ kind: z.literal("burn"), pct: z.number().positive(), sec: z.number().positive() }),
  /** Hồi máu bằng pct % sát thương của đòn, có mức trần mỗi giây (World). */
  z.object({ kind: z.literal("leech"), pct: z.number().positive() }),
]);
export type SkillRider = z.infer<typeof SkillRider>;

export const ActiveSkill = z
  .object({
    id: Id,
    name: z.string().min(1),
    desc: z.string().min(1),
    kind: SkillKind,
    element: ElementId,
    /** Hệ ngoài ngũ hành, dùng thay `element` khi xét khắc chế. */
    aspect: AspectId.optional(),
    /**
     * Khóa trong FX_MANIFEST cho hiệu ứng chính (bảng mục 5.3): chỗ nổ với explosion, arc, lightning;
     * vùng hoặc hào quang với đòn có duration; tia trúng với homing. Linh
     * thú triệu hồi vẽ bằng dải khung riêng (pet-anim.ts), không chiếu hiệu ứng này.
     */
    fx: z.string().nullable(),
    /** Hiệu ứng thay cho hình đạn. */
    body: z.string().optional(),
    /** Hiệu ứng ở yêu thú trúng đòn; homing không ghi thì dùng `fx`. */
    hit: z.string().optional(),
    /** Hiệu ứng quanh tu sĩ lúc ra chiêu. */
    cast: z.string().optional(),
    rider: SkillRider.optional(),
    base: SkillStats,
    /** Mức tăng khi lên cấp 2..8, cộng dồn vào base. Thần thông dung hợp không có. */
    upgrades: z.array(SkillStatsDelta),
    /** Trần số lượng, kể cả khi có bị động hay đột phá thêm vào. */
    maxAmount: z.number().int().min(1).optional(),
    evolved: z.boolean(),
    /** Thần thông riêng của công pháp công kích: chỉ vào bảng lên cấp khi đã lắp công pháp đó. */
    technique: z.boolean().optional(),
    /** Chiêu bản mệnh: chỉ tu sĩ khởi đầu bằng thần thông này mới có, không hợp kích. */
    innate: z.boolean().optional(),
    /** Chiêu riêng của một pháp bảo: chỉ có khi mặc món đó, không hợp kích. */
    artifact: z.boolean().optional(),
  })
  .refine((s) => s.upgrades.length === (s.evolved ? 0 : 7), {
    message: "thần thông thường có đúng 7 lần nâng (cấp 1 đến 8), thần thông dung hợp không có",
  });
export type ActiveSkill = z.infer<typeof ActiveSkill>;

/** Chỉ số chỉ dùng trong trận mà bị động tác động (mục 1.9). */
export const RunStat = z.enum([
  "might", // % sát thương
  "maxHp", // % sinh lực
  "moveSpeed", // % tốc độ di chuyển
  "magnet", // % tầm hút
  "area", // % diện tích
  "cooldown", // % giảm hồi chiêu
  "amount", // + số đạn
  "regen", // HP hồi mỗi giây
  "armor", // giảm sát thương phẳng
  "growth", // % linh khí nhận
  "luck", // + cơ duyên
  "duration", // % thời lượng
]);
export type RunStat = z.infer<typeof RunStat>;

export const PassiveSkill = z.object({
  id: Id,
  name: z.string().min(1),
  desc: z.string().min(1),
  stat: RunStat,
  /** Giá trị cộng dồn ở cấp 1..8 (không phải mức tăng mỗi cấp). */
  values: z.array(z.number()).length(8),
});
export type PassiveSkill = z.infer<typeof PassiveSkill>;

export const Fusion = z.object({
  id: Id,
  /** Thần thông công kích phải đạt cấp tối đa. */
  skill: Id,
  /** Bị động phải có trong trận (cấp nào cũng được). */
  passive: Id,
  /** Thần thông dung hợp thay thế skill. */
  result: Id,
});
export type Fusion = z.infer<typeof Fusion>;

export const MonsterTier = z.enum(["normal", "elite", "boss"]);

export const Monster = z.object({
  id: Id,
  name: z.string().min(1),
  tier: MonsterTier,
  element: ElementId,
  /** Hệ ngoài ngũ hành, dùng thay `element` khi xét khắc chế. */
  aspect: AspectId.optional(),
  hp: z.number().positive(),
  /** Sát thương mỗi lần chạm. */
  damage: z.number().min(0),
  def: z.number().min(0),
  /** Pixel mỗi giây. */
  speed: z.number().min(0),
  /** Bán kính va chạm, pixel. */
  radius: z.number().positive(),
  /** Linh khí rơi ra. */
  xp: z.number().min(0),
});
export type Monster = z.infer<typeof Monster>;

export const SpawnWave = z.object({
  fromSec: z.number().int().min(0),
  toSec: z.number().int().positive(),
  /** Số yêu thú sinh ra mỗi giây trong đợt này. */
  perSec: z.number().positive(),
  /** Nhân máu yêu thú trong đợt. */
  hpScale: z.number().positive(),
  /** Nhân sát thương chạm của yêu thú trong đợt; bỏ trống là 1. */
  dmgScale: z.number().positive().optional(),
  monsters: z.array(z.object({ id: Id, weight: z.number().positive() })).min(1),
});
export type SpawnWave = z.infer<typeof SpawnWave>;

export const EliteTrait = z.enum([
  "fast", // nhanh
  "shield", // khiên hấp thụ một phần máu
  "split", // phân thân khi chết
  "explode", // nổ khi chết, có vùng báo trước
]);
export type EliteTrait = z.infer<typeof EliteTrait>;

/** Cơ chế riêng của một giới (mục 1.8). Số đo bằng pixel trận và giây; damage và dps là phần sinh lực tối đa của người chơi. */
export const ZoneMechanic = z.discriminatedUnion("kind", [
  /** Vũng độc quanh người chơi; đứng trong vũng quá graceSec thì mất dps máu mỗi giây. */
  z.object({
    kind: z.literal("poisonPools"),
    count: z.number().int().min(1),
    radius: z.number().positive(),
    graceSec: z.number().min(0),
    dps: z.number().positive(),
    /** Vũng dời chỗ sau ngần này giây. */
    lifeSec: z.number().positive(),
  }),
  /** Dung nham phun theo vùng, có vòng báo trước. */
  z.object({
    kind: z.literal("lava"),
    everySec: z.number().positive(),
    count: z.number().int().min(1),
    radius: z.number().positive(),
    delay: z.number().positive(),
    damage: z.number().positive(),
  }),
  /** Mặt băng trơn: tốc độ đuổi theo hướng bấm với gia tốc accel (lần mỗi giây). */
  z.object({ kind: z.literal("ice"), accel: z.number().positive() }),
  /** Yêu thú thường có chance phần hồi sinh một lần với hpFraction máu. */
  z.object({
    kind: z.literal("reviveOnce"),
    chance: z.number().positive().max(1),
    hpFraction: z.number().positive().max(1),
    delay: z.number().min(0),
  }),
  /** Thủy triều: vòng an toàn quanh tâm bản đồ co giãn theo chu kỳ; ở ngoài mất dps mỗi giây. */
  z.object({
    kind: z.literal("tide"),
    maxRadius: z.number().positive(),
    minRadius: z.number().positive(),
    periodSec: z.number().positive(),
    dps: z.number().positive(),
  }),
  /** Sét đánh ngẫu nhiên quanh người chơi, trúng cả yêu thú. */
  z.object({
    kind: z.literal("lightning"),
    everySec: z.number().positive(),
    count: z.number().int().min(1),
    radius: z.number().positive(),
    delay: z.number().positive(),
    damage: z.number().positive(),
    /** Sát thương lên yêu thú, tính theo phần máu tối đa của loại đó. */
    monsterHpFraction: z.number().positive().max(1),
  }),
  /** Khe không gian: chạm vào bị dịch chuyển một đoạn jump theo hướng ngẫu nhiên. */
  z.object({
    kind: z.literal("rifts"),
    count: z.number().int().min(1),
    radius: z.number().positive(),
    lifeSec: z.number().positive(),
    jump: z.number().positive(),
  }),
  /** Lôi kiếp theo đợt: mỗi everySec một chuỗi strikes tia đuổi theo người chơi, mạnh dần. */
  z.object({
    kind: z.literal("tribulation"),
    everySec: z.number().positive(),
    strikes: z.number().int().min(1),
    gapSec: z.number().positive(),
    radius: z.number().positive(),
    delay: z.number().positive(),
    damage: z.number().positive(),
    /** Sát thương tăng thêm mỗi đợt, phần. */
    growth: z.number().min(0),
  }),
  /** Kiếm trận: mỗi everySec một loạt làn song song có báo trước, rồi kiếm bay dọc làn, trúng cả yêu thú. */
  z.object({
    kind: z.literal("swordLanes"),
    everySec: z.number().positive(),
    lanes: z.number().int().min(1).max(9),
    /** Khoảng cách giữa tâm hai làn. */
    spacing: z.number().positive(),
    width: z.number().positive(),
    delay: z.number().positive(),
    damage: z.number().positive(),
    monsterHpFraction: z.number().positive().max(1),
  }),
  /** Trụ chiêu hồn: còn trụ thì yêu thú nhanh hơn; đứng cạnh đủ breakSec thì phá được, nổ vào bầy và hồi máu. */
  z.object({
    kind: z.literal("soulPillar"),
    everySec: z.number().positive(),
    distance: z.number().positive(),
    radius: z.number().positive(),
    breakSec: z.number().positive(),
    speedMult: z.number().min(1),
    blastRadius: z.number().positive(),
    monsterHpFraction: z.number().positive().max(1),
    healFraction: z.number().min(0).max(1),
  }),
  /** Sương mù: chỉ thấy trong bán kính sight; chạm linh đăng thì sáng rộng litSec giây và choáng yêu thú gần đó. */
  z.object({
    kind: z.literal("fog"),
    sight: z.number().positive(),
    litSight: z.number().positive(),
    litSec: z.number().positive(),
    lamps: z.number().int().min(1),
    lampRadius: z.number().positive(),
    lampLifeSec: z.number().positive(),
    stunRadius: z.number().positive(),
    stunSec: z.number().positive(),
  }),
  /** Đại trận thiêu trời: hiện một trận nhãn; hết warnSec ai đứng ngoài đều cháy, kể cả yêu thú. */
  z.object({
    kind: z.literal("shelter"),
    everySec: z.number().positive(),
    warnSec: z.number().positive(),
    distance: z.number().positive(),
    radius: z.number().positive(),
    damage: z.number().positive(),
    monsterHpFraction: z.number().positive().max(1),
  }),
  /** Lưu sa: hố cát làm chậm cả người chơi lẫn yêu thú; người chơi đứng quá graceSec thì mất máu. */
  z.object({
    kind: z.literal("quicksand"),
    count: z.number().int().min(1),
    radius: z.number().positive(),
    lifeSec: z.number().positive(),
    playerSpeed: z.number().positive().max(1),
    monsterSpeed: z.number().positive().max(1),
    graceSec: z.number().min(0),
    dps: z.number().positive(),
  }),
  /** Hố đen: hút người chơi và yêu thú về tâm, nghiền mọi thứ trong lõi. */
  z.object({
    kind: z.literal("blackHole"),
    everySec: z.number().positive(),
    lifeSec: z.number().positive(),
    distance: z.number().positive(),
    radius: z.number().positive(),
    core: z.number().positive(),
    /** Tốc độ hút ở sát lõi; giảm dần về 0 ở mép. */
    pull: z.number().positive(),
    monsterPull: z.number().positive(),
    dps: z.number().positive(),
    monsterDps: z.number().positive(),
  }),
  /** Quang luân: một trụ quang mọc lên, các tia sáng quay quanh nó; chạm tia là bỏng, kể cả yêu thú. */
  z.object({
    kind: z.literal("sunWheel"),
    everySec: z.number().positive(),
    /** Giây tia còn mờ, chưa gây sát thương. */
    warnSec: z.number().positive(),
    lifeSec: z.number().positive(),
    distance: z.number().positive(),
    arms: z.number().int().min(1),
    reach: z.number().positive(),
    width: z.number().positive(),
    /** Radian mỗi giây. */
    spin: z.number().positive(),
    damage: z.number().positive(),
    monsterDps: z.number().positive(),
  }),
  /** Bánh răng: mỗi đợt vài bánh răng lớn lăn thẳng theo đường đã vạch, nghiền cả yêu thú. */
  z.object({
    kind: z.literal("gears"),
    everySec: z.number().positive(),
    count: z.number().int().min(1),
    radius: z.number().positive(),
    /** Đường lăn dài bấy nhiêu pixel, tâm đường ở gần người chơi. */
    length: z.number().positive(),
    speed: z.number().positive(),
    delay: z.number().positive(),
    damage: z.number().positive(),
    monsterDps: z.number().positive(),
  }),
  /** Biển sâu: hơi thở cạn dần, hết hơi thì mất dps máu mỗi giây; chạm bọt khí để thở và làm choáng yêu thú gần đó. */
  z.object({
    kind: z.literal("breath"),
    maxSec: z.number().positive(),
    bubbles: z.number().int().min(1),
    bubbleRadius: z.number().positive(),
    bubbleLifeSec: z.number().positive(),
    refillSec: z.number().positive(),
    dps: z.number().positive(),
    stunRadius: z.number().positive(),
    stunSec: z.number().positive(),
  }),
  /** Bốn mùa luân phiên Xuân, Hạ, Thu, Đông; mùa nào cũng tác động cả người chơi lẫn yêu thú. */
  z.object({
    kind: z.literal("seasons"),
    /** Mỗi mùa dài bấy nhiêu giây. */
    seasonSec: z.number().positive(),
    /** Xuân: phần sinh lực hồi mỗi giây; boss không hồi. */
    playerHeal: z.number().positive().max(1),
    monsterHeal: z.number().positive().max(1),
    /** Hạ: nhân sát thương gây ra và phải chịu. */
    might: z.number().min(1),
    hurt: z.number().min(1),
    /** Thu: nhân linh khí yêu thú rơi ra. */
    xpMult: z.number().min(1),
    /** Đông: nhân tốc độ. */
    playerSpeed: z.number().positive().max(1),
    monsterSpeed: z.number().positive().max(1),
  }),
  /** Thiên Môn: ba cổng Sinh, Thương, Tử hiện quanh người chơi, bước vào một cổng; bỏ cả ba thì đá trời giáng. */
  z.object({
    kind: z.literal("gates"),
    everySec: z.number().positive(),
    staySec: z.number().positive(),
    distance: z.number().positive(),
    radius: z.number().positive(),
    /** Sinh môn: hồi phần sinh lực tối đa, đổi lại yêu thú nhanh hơn một lúc. */
    heal: z.number().positive().max(1),
    haste: z.number().min(1),
    hasteSec: z.number().positive(),
    /** Thương môn: nhân sát thương gây ra và phải chịu một lúc. */
    might: z.number().min(1),
    hurt: z.number().min(1),
    mightSec: z.number().positive(),
    /** Tử môn: quét yêu thú quanh người chơi, mất phần sinh lực đang có. */
    sweepRadius: z.number().positive(),
    sweepHpFraction: z.number().positive().max(1),
    hpCost: z.number().positive().max(0.9),
    /** Không chọn: mấy tảng đá rơi đuổi theo người chơi, có báo trước. */
    rocks: z.number().int().min(1),
    rockGapSec: z.number().positive(),
    rockRadius: z.number().positive(),
    rockDelay: z.number().positive(),
    rockDamage: z.number().positive(),
  }),
]);
export type ZoneMechanic = z.infer<typeof ZoneMechanic>;

export const Zone = z.object({
  id: Id,
  name: z.string().min(1),
  element: ElementId,
  /** Hệ ngoài ngũ hành, dùng thay `element` khi xét khắc chế. */
  aspect: AspectId.optional(),
  /** Cấp giới, nhân vào tu vi sau trận (mục 1.3). */
  tier: z.number().int().min(1),
  /** Bậc cảnh giới L để Thử thách ngày và vũ khí truyền thuyết nhắm tới giới này. Không khóa cửa vào giới. */
  unlockRealm: z.number().int().min(0),
  durationSec: z.number().int().positive(),
  waves: z.array(SpawnWave).min(1),
  elites: z.array(
    z.object({
      atSec: z.number().int().min(0),
      id: Id,
      count: z.number().int().min(1),
      /** 1 đến 2 thuộc tính (mục 1.9). */
      traits: z.array(EliteTrait).min(1).max(2),
      /** Nhân máu và sát thương; bỏ trống là 1. Chỉ Vô tận dùng. */
      hpScale: z.number().positive().optional(),
      dmgScale: z.number().positive().optional(),
    }),
  ),
  boss: z.object({ atSec: z.number().int().min(0), id: Id }),
  /** Mô tả ngắn cơ chế riêng cho màn chọn giới. */
  mechanicDesc: z.string().min(1).optional(),
  mechanic: ZoneMechanic.optional(),
  /** Giới nhánh: chơi thêm ở cùng cảnh giới với một giới chính, không có trọng tháp. */
  branch: z.boolean().optional(),
});
export type Zone = z.infer<typeof Zone>;

/** Đòn của boss; đòn lớn luôn có vùng báo trước (mục 1.9). */
export const BossAttack = z.discriminatedUnion("kind", [
  /** Đập xuống chỗ người chơi đang đứng; count > 1 thì rải quanh. */
  z.object({
    kind: z.literal("slam"),
    radius: z.number().positive(),
    delay: z.number().positive(),
    damage: z.number().positive(),
    count: z.number().int().min(1),
    spread: z.number().min(0),
  }),
  /** Sóng quanh boss: đứng gần là trúng. */
  z.object({
    kind: z.literal("nova"),
    radius: z.number().positive(),
    delay: z.number().positive(),
    damage: z.number().positive(),
  }),
  /** Gọi yêu thú thường ra quanh boss (không tính vào số diệt). */
  z.object({ kind: z.literal("summon"), monster: Id, count: z.number().int().min(1) }),
]);
export type BossAttack = z.infer<typeof BossAttack>;

/** Đòn riêng của từng boss (data/boss-moves.ts). */
export const BossMoveId = z.enum([
  "re-dam",
  "mam-cay",
  "phun-doc",
  "xoay-doc",
  "lao-lua",
  "chu-thap",
  "gai-bang",
  "vong-bang",
  "chem-nua-vong",
  "quan-hon",
  "nhay-bo",
  "vong-mau",
  "vong-kiem",
  "ban-co",
  "dan-loi",
  "loi-cau",
  "long-xuong",
  "quy-hoi",
  "sau-lung",
  "phan-than",
  "lan-suong",
  "quat-duoi",
  "long-lua",
  "niet-ban",
  "kim-quang",
  "cuu-loi",
  "sat-hong",
  "loc-cat",
  "hut-loi",
  "muon-chieu",
  "nhat-thuc",
  "luc-duc",
  "phi-luan",
  "ep-tuong",
  "xuc-tu",
  "hai-ba",
  "la-dao",
  "tu-quy",
  "cuu-thu",
  "ap-mon",
]);
export type BossMoveId = z.infer<typeof BossMoveId>;

export const Boss = z.object({
  /** Id yêu thú tier boss. */
  id: Id,
  /** Đòn từ pha 2 và tuyệt chiêu pha 3; `damage` là sát thương chuẩn, từng đòn nhân thêm. */
  special: z.object({ move: BossMoveId, ultimate: BossMoveId, damage: z.number().positive() }),
  phases: z
    .array(
      z.object({
        /** Pha bắt đầu khi máu còn dưới tỉ lệ này (pha đầu là 1). */
        hpBelow: z.number().gt(0).max(1),
        cooldown: z.number().positive(),
        speedScale: z.number().positive(),
        attacks: z.array(BossAttack).min(1),
      }),
    )
    .length(3),
});
export type Boss = z.infer<typeof Boss>;

export const CharacterTalent = z.discriminatedUnion("kind", [
  /** Mỗi `every` cấp trong trận, thần thông khởi đầu +amount đạn. */
  z.object({
    kind: z.literal("amountPerLevels"),
    every: z.number().int().min(1),
    amount: z.number().int().min(1),
  }),
  /** Cộng thẳng vào một chỉ số trận. */
  z.object({ kind: z.literal("stat"), stat: RunStat, value: z.number() }),
  /** Thể tu: sinh lực +hpPct%, giảm damageTakenPct% sát thương nhận. */
  z.object({
    kind: z.literal("tank"),
    hpPct: z.number().positive(),
    damageTakenPct: z.number().positive().max(90),
  }),
  /** Lôi tu: mỗi đòn trúng có chance% làm choáng yêu thú thường và tinh anh `sec` giây. */
  z.object({
    kind: z.literal("stun"),
    chance: z.number().positive().max(100),
    sec: z.number().positive(),
  }),
  /** Đan tu: đan hồi máu trên đất hồi gấp `mult`. */
  z.object({ kind: z.literal("pickupHeal"), mult: z.number().positive() }),
  /** Ngự thú sư: thần thông triệu hồi +pct% sát thương mỗi cấp trong trận. */
  z.object({ kind: z.literal("summonPerLevel"), pct: z.number().positive() }),
  /** Thủy tu: thần thông +pct% sát thương khi đang di chuyển. */
  z.object({ kind: z.literal("flow"), pct: z.number().positive() }),
  /** Băng tu: thần thông +pct% sát thương lên yêu thú đang bị làm chậm. */
  z.object({ kind: z.literal("chill"), pct: z.number().positive() }),
  /** Hỗn Độn tu: thần thông +pct% sát thương với mỗi hệ khác nhau trong các thần thông đang mang. */
  z.object({ kind: z.literal("myriad"), pct: z.number().positive() }),
  /** Phật tu: hồi pct% sinh lực tối đa mỗi giây. */
  z.object({ kind: z.literal("regenPct"), pct: z.number().positive() }),
  /** Ma tu: hút máu +lifesteal% nhưng không nhặt được đan hồi máu. */
  z.object({ kind: z.literal("bloodPact"), lifesteal: z.number().positive() }),
]);
export type CharacterTalent = z.infer<typeof CharacterTalent>;

/** Bậc tu sĩ: bậc cao khó mở khóa hơn và mạnh hơn. */
export const CharacterTierId = z.enum(["pham", "linh", "dia", "thien"]);
export type CharacterTierId = z.infer<typeof CharacterTierId>;

export const CharacterNeed = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("default") }),
  z.object({ kind: z.literal("realm"), level: z.number().int().min(0) }),
  /** Tổng số tinh anh đã diệt qua mọi trận. */
  z.object({ kind: z.literal("elites"), count: z.number().int().min(1) }),
  /** Tổng số lò đan đã luyện. */
  z.object({ kind: z.literal("crafts"), count: z.number().int().min(1) }),
  /** Tổng số trận thắng. */
  z.object({ kind: z.literal("wins"), count: z.number().int().min(1) }),
  /** Đã phá đảo một giới. */
  z.object({ kind: z.literal("zoneCleared"), zoneId: Id }),
  /** Đã vượt tầng này của Thông Thiên Tháp, đếm từ chân tháp. */
  z.object({ kind: z.literal("tower"), floor: z.number().int().min(1) }),
]);
export type CharacterNeed = z.infer<typeof CharacterNeed>;

export const Character = z.object({
  id: Id,
  name: z.string().min(1),
  tier: CharacterTierId,
  desc: z.string().min(1),
  startSkill: Id,
  talent: CharacterTalent,
  talentDesc: z.string().min(1),
  unlock: CharacterNeed,
  /** Điều kiện thêm, phải đủ hết cùng với `unlock`. */
  unlockAlso: z.array(CharacterNeed).optional(),
});
export type Character = z.infer<typeof Character>;

export const RunRules = z.object({
  fixedStep: z.number().positive(),
  /** Ô cho thần thông hợp kích được; chưa kể ô tu sĩ, công pháp chính, phụ và pháp bảo. */
  maxActiveSkills: z.number().int().min(1),
  maxPassiveSkills: z.number().int().min(1),
  maxSkillLevel: z.number().int().min(1),
  levelUpChoices: z.number().int().min(2),
  /** Từ mức cơ duyên này thì có thêm một lựa chọn. */
  extraChoiceLuck: z.number().min(0),
  baseRerolls: z.number().int().min(0),
  baseBanishes: z.number().int().min(0),
  maxAliveMonsters: z.number().int().min(1),
  maxDamageNumbers: z.number().int().min(1),
  /** Sau khi hết giờ, trận đấu boss được kéo dài tối đa bao nhiêu giây. */
  bossFightMaxSec: z.number().int().min(0),
  /** Rương tối đa từ linh đàn và vật phẩm trên đất trong một trận (để kiểm tra kết quả). */
  maxBonusChests: z.number().int().min(0),
  /** Linh khí cần để lên cấp kế: first + step·(cấp − 1). */
  xpCurve: z.object({ first: z.number().positive(), step: z.number().min(0) }),
  /** Thuộc tính tinh anh. */
  eliteTraits: z.object({
    fastSpeed: z.number().positive(),
    shieldFraction: z.number().gt(0).lt(1),
    splitCount: z.number().int().min(1),
    splitHpFraction: z.number().gt(0).max(1),
    explodeRadius: z.number().positive(),
    explodeDelay: z.number().positive(),
    /** Sát thương vụ nổ, tính theo số lần sát thương chạm của tinh anh. */
    explodeDamage: z.number().positive(),
  }),
  /** Vật phẩm trên đất rơi từ yêu thú thường, xác suất mỗi con. */
  drops: z.object({
    heal: z.number().min(0).max(1),
    magnet: z.number().min(0).max(1),
    bomb: z.number().min(0).max(1),
    healFraction: z.number().gt(0).max(1),
    bombRadius: z.number().positive(),
    /** Nam châm, linh sủng, bí thuật và Đạo chủng chỉ hút linh khí trong bán kính này. */
    magnetRadius: z.number().positive(),
  }),
  /** Linh đàn thử thách (mục 1.8). */
  shrines: z.object({
    firstAtSec: z.number().min(0),
    everySec: z.number().positive(),
    distance: z.number().positive(),
    killCount: z.number().int().min(1),
    killWithinSec: z.number().positive(),
    standSec: z.number().positive(),
    standRadius: z.number().positive(),
    noHitSec: z.number().positive(),
    buffMight: z.number().positive(),
    buffSec: z.number().positive(),
  }),
  player: z.object({
    /** Chỉ số tạm cho trận khi chưa có computeStats (T12 thay bằng chỉ số thật). */
    baseHp: z.number().positive(),
    baseAtk: z.number().positive(),
    /** % bạo kích và % bạo thương gốc (mục 1.4). */
    baseCrit: z.number().min(0),
    baseCritDmg: z.number().min(100),
    moveSpeed: z.number().positive(),
    magnet: z.number().positive(),
    radius: z.number().positive(),
    invulnSec: z.number().min(0),
  }),
});
export type RunRules = z.infer<typeof RunRules>;

/** Một bậc cảnh giới (mục 1.3). */
export const Realm = z.object({
  level: z.number().int().min(0),
  major: Id,
  majorName: z.string().min(1),
  /** Tầng trong đại cảnh giới, đếm từ 0. */
  stage: z.number().int().min(0),
  name: z.string().min(1),
  /** Tu vi cần để lên bậc kế; 0 ở bậc cuối. */
  expToNext: z.number().int().min(0),
  /** Nhân vào máu và công gốc của trận. */
  statMultiplier: z.number().positive(),
  /** Có giá trị khi tới bậc này phải đột phá: cần đan nào, tỉ lệ gốc, phần tu vi mất nếu thất bại. */
  breakthrough: z
    .object({
      pill: Id,
      baseChance: z.number().min(0).max(1),
      failExpLoss: z.number().min(0).max(1),
    })
    .nullable(),
});
export type Realm = z.infer<typeof Realm>;

/** 10 nhóm trang bị (mục 1.5). */
export const GearSlot = z.enum([
  "weapon",
  "head",
  "body",
  "hands",
  "belt",
  "feet",
  "jade",
  "ring",
  "necklace",
  "artifact",
]);
export type GearSlot = z.infer<typeof GearSlot>;

/**
 * Chỉ số trên trang bị. Nhóm đầu là chỉ số nhân vật (mục 1.4), nhóm sau là chỉ số trận
 * (giống tâm pháp bị động, mục 1.9). computeStats cộng chúng ở T16.
 */
export const GearStat = z.enum([
  "atk", // + công phẳng
  "hp", // + sinh lực phẳng
  "def", // + thủ phẳng, giảm sát thương nhận
  "spd", // % tốc độ di chuyển
  "crit", // % bạo kích
  "critDmg", // % bạo thương
  "dodge", // % né
  "luck", // + cơ duyên
  "hpPct", // % sinh lực
  "lifesteal", // % hút máu
  "might", // % sát thương
  "area", // % diện tích
  "cooldown", // % giảm hồi chiêu
  "amount", // + số đạn
  "magnet", // % tầm hút
  "regen", // sinh lực hồi mỗi giây
  "growth", // % linh khí nhận
  "duration", // % thời lượng
]);
export type GearStat = z.infer<typeof GearStat>;

const GearStatValue = z.object({ stat: GearStat, value: z.number().positive() });

export const GearTemplate = z.object({
  id: Id,
  slot: GearSlot,
  name: z.string().min(1),
  desc: z.string().min(1),
  /** Chỉ số chính ở cấp đồ 0, Phàm phẩm; nhân phẩm chất, 1.12^cấp đồ và cường hóa. */
  main: z.array(GearStatValue),
  /** Chỉ pháp bảo: thần thông chủ động riêng mang vào trận. */
  skill: Id.optional(),
  /** Thuộc bộ trang bị này; chỉ rơi ở các giới của bộ. */
  set: Id.optional(),
});
export type GearTemplate = z.infer<typeof GearTemplate>;

export const Affix = z.object({
  id: Id,
  name: z.string().min(1),
  stat: GearStat,
  /** Khoảng gốc ở cấp đồ 0; giá trị = khoảng × 1.12^cấp × roll 0.6..1.0 (mục 1.5). */
  min: z.number().positive(),
  max: z.number().positive(),
  weight: z.number().positive(),
  /** Chỉ ra ở các nhóm này; bỏ trống là mọi nhóm. */
  slots: z.array(GearSlot).optional(),
  /** Chỉ số trận nguyên đơn vị (số đạn) thì không nhân theo cấp đồ. */
  flat: z.boolean().optional(),
});
export type Affix = z.infer<typeof Affix>;

/** Thiên phú của đồ Thần phẩm: hiệu ứng đặc biệt (mục 1.1, 1.5). */
export const GodTalent = z.object({
  id: Id,
  name: z.string().min(1),
  desc: z.string().min(1),
  effect: z.discriminatedUnion("kind", [
    /** Đòn đầu mỗi trận chắc chắn bạo kích. */
    z.object({ kind: z.literal("firstHitCrit") }),
    /** Dưới ngưỡng % máu thì +value% sát thương. */
    z.object({
      kind: z.literal("lowHpMight"),
      below: z.number().min(0).max(1),
      value: z.number(),
    }),
    /** Hồi sinh một lần mỗi trận với % máu. */
    z.object({ kind: z.literal("revive"), hpPct: z.number().positive() }),
    /** Mỗi `every` yêu thú diệt được thì hồi value sinh lực. */
    z.object({
      kind: z.literal("healPerKills"),
      every: z.number().int().min(1),
      value: z.number().positive(),
    }),
    /** Cộng thẳng một chỉ số. */
    z.object({ kind: z.literal("stat"), stat: GearStat, value: z.number() }),
  ]),
  /** Chỉ ra ở các nhóm này; bỏ trống là mọi nhóm. */
  slots: z.array(GearSlot).optional(),
});
export type GodTalent = z.infer<typeof GodTalent>;

/** 5 loại công pháp (mục 1.6). */
export const TechniqueKind = z.enum(["tam-phap", "cong-kich", "than-phap", "ho-the", "bi-thuat"]);
export type TechniqueKind = z.infer<typeof TechniqueKind>;

/**
 * Bí thuật: bị động có sẵn từ đầu trận. Giá trị là mức tầng 1, Phàm phẩm; tầng, phẩm và cùng hệ
 * nhân vào (riêng `passive` thì tầng quyết định cấp bị động lúc vào trận).
 */
export const SecretEffect = z.discriminatedUnion("kind", [
  /** Dưới ngưỡng % máu thì +value% sát thương. */
  z.object({ kind: z.literal("lowHpMight"), below: z.number().min(0).max(1), value: z.number() }),
  /** Mỗi `every` yêu thú diệt được thì hồi value sinh lực. */
  z.object({
    kind: z.literal("healPerKills"),
    every: z.number().int().min(1),
    value: z.number().positive(),
  }),
  /** Hồi sinh một lần mỗi trận với % máu (tối đa 100). */
  z.object({ kind: z.literal("revive"), hpPct: z.number().positive() }),
  /** Vào trận đã có sẵn bị động này. */
  z.object({ kind: z.literal("passive"), passive: Id }),
]);
export type SecretEffect = z.infer<typeof SecretEffect>;

/** Lúc công pháp tự kích hoạt trong trận. `sec` ở hurt và low là thời gian hồi. */
export const ProcWhen = z.discriminatedUnion("on", [
  z.object({ on: z.literal("every"), sec: z.number().positive() }),
  z.object({ on: z.literal("hurt"), sec: z.number().positive() }),
  z.object({ on: z.literal("low"), below: z.number().min(0).max(1), sec: z.number().positive() }),
  /** Đi liên tục đủ `sec` giây. */
  z.object({ on: z.literal("move"), sec: z.number().positive() }),
  z.object({ on: z.literal("kills"), count: z.number().int().min(1) }),
  z.object({ on: z.literal("levelUp") }),
]);
export type ProcWhen = z.infer<typeof ProcWhen>;

const ProcRadius = z.number().positive();
/** Việc công pháp làm khi kích hoạt. `damage` là hệ số công lực, `pct` là phần trăm. */
export const ProcAct = z.discriminatedUnion("do", [
  /** Vòng nổ quanh người; `damage` 0 là chỉ khống chế. */
  z.object({
    do: z.literal("blast"),
    radius: ProcRadius,
    damage: z.number().min(0),
    slowPct: z.number().min(0).max(90).default(0),
    stunSec: z.number().min(0).default(0),
  }),
  /** Giáng xuống `count` yêu thú ngẫu nhiên trên màn hình. */
  z.object({
    do: z.literal("strike"),
    count: z.number().int().min(1),
    radius: ProcRadius,
    damage: z.number().positive(),
    slowPct: z.number().min(0).max(90).default(0),
  }),
  z.object({ do: z.literal("heal"), pct: z.number().positive() }),
  /** Khiên bằng `pct` sinh lực tối đa, tan sau `sec` giây. */
  z.object({ do: z.literal("shield"), pct: z.number().positive(), sec: z.number().positive() }),
  z.object({ do: z.literal("haste"), pct: z.number().positive(), sec: z.number().positive() }),
  z.object({ do: z.literal("might"), pct: z.number().positive(), sec: z.number().positive() }),
  z.object({ do: z.literal("magnet") }),
  /** Lao từ người tới `count` yêu thú ngẫu nhiên, trúng mọi con trên đường dài `length`. */
  z.object({
    do: z.literal("rush"),
    count: z.number().int().min(1),
    length: z.number().positive(),
    radius: ProcRadius,
    damage: z.number().positive(),
  }),
  /**
   * Vùng nằm lại `sec` giây ở chỗ một yêu thú, mỗi nửa giây gây `damage`; `pull` là tốc độ hút yêu
   * thú vào tâm, pixel mỗi giây.
   */
  z.object({
    do: z.literal("pool"),
    radius: ProcRadius,
    damage: z.number().positive(),
    sec: z.number().positive(),
    slowPct: z.number().min(0).max(90).default(0),
    pull: z.number().min(0).default(0),
  }),
  /** Đẩy yêu thú quanh người ra xa; boss không bị đẩy. */
  z.object({ do: z.literal("shove"), radius: ProcRadius, distance: z.number().positive() }),
  /** Dịch chuyển theo hướng đang đi, bất tử trong chốc lát. */
  z.object({ do: z.literal("dash"), distance: z.number().positive() }),
]);
export type ProcAct = z.infer<typeof ProcAct>;

export const TechniqueProc = z.object({
  when: ProcWhen,
  acts: z.array(ProcAct).min(1),
  /** Hiệu ứng trong FX_MANIFEST: quanh người, hoặc ở chỗ giáng xuống với strike. */
  fx: z.string(),
  /** Hiệu ứng ở chỗ tới của dash. */
  fxEnd: z.string().optional(),
});
export type TechniqueProc = z.infer<typeof TechniqueProc>;

/** Chỉ số mà hiệu ứng bộ nhân vào sau cùng, nên giữ nguyên giá trị ở mọi cấp đồ và không chạm trần. */
export const SetBoostStat = z.enum(["hp", "atk", "armor", "critDmg"]);
export type SetBoostStat = z.infer<typeof SetBoostStat>;

/**
 * Bộ trang bị: bốn món ở bốn ô khác nhau, chỉ rơi ở các giới trong `zones`. Mặc đủ 2 món thì nhân
 * chỉ số, đủ 4 món thì thêm một hiệu ứng tự kích hoạt trong trận (sim/procs.ts).
 */
export const GearSet = z.object({
  id: Id,
  name: z.string().min(1),
  /** Chữ ngắn dán trên ô đồ. */
  short: z.string().min(1).max(5),
  /** Hệ của đòn do hiệu ứng 4 món gây ra. */
  element: ElementId,
  zones: z.array(Id).min(1),
  /** Đủ 2 món: % nhân vào chỉ số cuối. */
  two: z.partialRecord(SetBoostStat, z.number().positive()),
  /** Đủ 4 món. */
  four: TechniqueProc,
});
export type GearSet = z.infer<typeof GearSet>;

/** Độ mạnh vốn có của một quyển công pháp, tách với 7 phẩm chất. */
export const TechniqueGrade = z.enum(["yeu", "thuong", "manh", "cuc"]);
export type TechniqueGrade = z.infer<typeof TechniqueGrade>;

export const Technique = z
  .object({
    id: Id,
    name: z.string().min(1),
    desc: z.string().min(1),
    kind: TechniqueKind,
    element: ElementId,
    /** Hệ ngoài ngũ hành, dùng thay `element` khi xét khắc chế. */
    aspect: AspectId.optional(),
    grade: TechniqueGrade,
    /** Chỉ số cộng vào computeStats ở tầng 1, Phàm phẩm. */
    stats: z.partialRecord(GearStat, z.number().positive()).default({}),
    /** Tâm pháp: % tu vi nhận sau trận. */
    expPct: z.number().positive().optional(),
    /** Công kích: % sát thương cho thần thông cùng hệ. */
    /** Chỉ boss giới cuối rơi, rất hiếm (engine/rare-scrolls.ts); không có trong rương Bảo Các. */
    rare: RareScroll.optional(),
    elementDamage: z.number().positive().optional(),
    /** Công kích: thần thông riêng, chủ tu thì có sẵn từ đầu trận, phụ tu thì vào bảng lên cấp. */
    skill: Id.optional(),
    /** Bí thuật. */
    secret: SecretEffect.optional(),
    /** Tự kích hoạt trong trận; loại nào cũng có thể có, trừ Công kích đã có thần thông riêng. */
    proc: TechniqueProc.optional(),
  })
  .refine((t) => (t.kind === "tam-phap") === (t.expPct !== undefined), {
    message: "chỉ tâm pháp mới có expPct, và tâm pháp phải có",
  })
  .refine((t) => (t.kind === "cong-kich") === (t.elementDamage !== undefined), {
    message: "chỉ công kích mới có elementDamage, và công kích phải có",
  })
  .refine((t) => (t.kind === "bi-thuat" ? !!t.secret !== !!t.proc : !t.secret), {
    message: "bí thuật có đúng một trong secret và proc, loại khác không có secret",
  })
  .refine((t) => t.proc === undefined || t.kind !== "cong-kich", {
    message: "công kích dùng thần thông riêng, không có proc",
  })
  .refine((t) => t.skill === undefined || t.kind === "cong-kich", {
    message: "chỉ công kích mới có thần thông riêng",
  });
export type Technique = z.infer<typeof Technique>;

/** Thảo dược (mục 1.7). Rơi trong bí cảnh từ giới bậc `zoneTier` trở lên. */
export const Herb = z.object({
  id: Id,
  name: z.string().min(1),
  desc: z.string().min(1),
  element: ElementId,
  zoneTier: z.number().int().min(1),
  /** "boss": chỉ boss và tinh anh rơi (RUN_REWARDS.bossHerbs), không nằm trong lượt hái thường. */
  source: z.enum(["any", "boss"]).default("any"),
});
export type Herb = z.infer<typeof Herb>;

/** Hiệu dụng của đan khi dùng. Giá trị là mức Phàm phẩm, nhân hệ số phẩm của viên đan. */
export const PillEffect = z.discriminatedUnion("kind", [
  /** Tu vi đan: cộng % tu vi cần để lên bậc hiện tại. */
  /** Cộng pct% tu vi cần ở bậc hiện tại, nhưng một viên Phàm phẩm không quá `max` tu vi. */
  z.object({
    kind: z.literal("cultivation"),
    pct: z.number().positive(),
    max: z.number().int().positive(),
  }),
  /** Đột phá đan: dùng khi đột phá, không dùng trực tiếp. */
  z.object({ kind: z.literal("breakthrough") }),
  /**
   * Đan hỗ trợ độ kiếp, uống kèm đan đột phá. `chance` cộng vào tỉ lệ; `guard` là phần tu vi giữ
   * được khi thất bại, có guard thì không bị Tâm ma. Mỗi bậc phẩm trên Phàm cộng thêm `perTier`.
   */
  z.object({
    kind: z.literal("tribulation"),
    stat: z.enum(["chance", "guard"]),
    value: z.number().positive().max(1),
    perTier: z.number().min(0).max(1),
  }),
  /** Buff đan: cộng chỉ số cho `runs` trận kế tiếp. */
  z.object({
    kind: z.literal("buff"),
    stat: GearStat,
    value: z.number().positive(),
    runs: z.number().int().min(1),
  }),
  /** Xóa Tâm ma đang ám một tu sĩ. Phẩm nào cũng xóa hết. */
  z.object({ kind: z.literal("cleanse") }),
  /** Tẩy tủy đan: roll lại linh căn, cần phẩm tối thiểu. */
  z.object({ kind: z.literal("reroot"), minTier: z.number().int().min(1).max(7) }),
]);
export type PillEffect = z.infer<typeof PillEffect>;

/** Đan phương: công thức ra một loại đan. */
export const Recipe = z.object({
  /** Cũng là mã viên đan trong kho chồng. */
  id: Id,
  name: z.string().min(1),
  desc: z.string().min(1),
  /** Cấp đan phương, so với cấp Đan thuật. */
  level: z.number().int().min(1),
  baseChance: z.number().min(0).max(1),
  herbs: z.array(z.object({ herb: Id, qty: z.number().int().min(1) })).min(1),
  effect: PillEffect,
});
export type Recipe = z.infer<typeof Recipe>;

/** Hiệu ứng một nút Linh mạch mỗi cấp (mục 1.8b). */
export const MetaEffect = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("stat"), stat: GearStat, perLevel: z.number().positive() }),
  /** + lượt làm mới khi lên cấp trong trận. */
  z.object({ kind: z.literal("rerolls"), perLevel: z.number().int().positive() }),
  /** + lượt cấm. */
  z.object({ kind: z.literal("banishes"), perLevel: z.number().int().positive() }),
  /** Hồi sinh một lần mỗi trận với % máu theo cấp. */
  z.object({ kind: z.literal("revive"), hpPctPerLevel: z.number().positive() }),
  /** % sát thương cho thần thông một hệ. */
  z.object({ kind: z.literal("element"), element: ElementId, perLevel: z.number().positive() }),
  /** % sát thương lên tinh anh và boss. */
  z.object({ kind: z.literal("bossDamage"), perLevel: z.number().positive() }),
  /** % hồi thêm khi nhặt đan trên đất. */
  z.object({ kind: z.literal("healPct"), perLevel: z.number().positive() }),
  /** Cương khí đỡ một đòn, tụ lại sau `base − perLevel × (cấp − 1)` giây. */
  z.object({ kind: z.literal("ward"), base: z.number().positive(), perLevel: z.number().min(0) }),
  /** Thêm lựa chọn mỗi lần lên cấp trong trận. */
  z.object({ kind: z.literal("choices"), perLevel: z.number().int().positive() }),
  /** Vào trận được chọn miễn phí ngần này lần. */
  z.object({ kind: z.literal("startPicks"), perLevel: z.number().int().positive() }),
  /** Thưởng sau trận: % tu vi, % linh thạch, % Ngộ đạo. */
  z.object({ kind: z.literal("expPct"), perLevel: z.number().positive() }),
  z.object({ kind: z.literal("stonesPct"), perLevel: z.number().positive() }),
  z.object({ kind: z.literal("insightPct"), perLevel: z.number().positive() }),
  /** Thêm thảo dược mỗi trận sống từ 3 phút. */
  z.object({ kind: z.literal("herbs"), perLevel: z.number().int().positive() }),
  /** Đạo quả: nhiều chỉ số một lúc, có thể có mặt trái (số âm). */
  z.object({
    kind: z.literal("stats"),
    stats: z.array(z.object({ stat: GearStat, value: z.number() })).min(2),
  }),
]);
export type MetaEffect = z.infer<typeof MetaEffect>;

/** Nút Linh mạch: cây dùng chung cho mọi tu sĩ, mua bằng linh thạch. */
export const MetaNode = z.object({
  id: Id,
  name: z.string().min(1),
  desc: z.string().min(1),
  /** Phải có ít nhất cấp 1 ở mọi nút này mới mua được. */
  requires: z.array(Id),
  /** Đường tắt: có ít nhất cấp 1 ở một nút này thì khỏi cần `requires`. */
  anyOf: z.array(Id).optional(),
  maxLevel: z.number().int().min(1).max(20),
  /** Giá cấp L+1 = round(base × growth^L) linh thạch. */
  cost: z.object({ base: z.number().int().positive(), growth: z.number().min(1) }),
  effect: MetaEffect,
  /** Các nút cùng nhóm chỉ mở được một (Đạo quả). */
  exclusive: Id.optional(),
});
export type MetaNode = z.infer<typeof MetaNode>;

/** Mục tiêu một thử thách Đạo tâm, xét trên một trận của đúng tu sĩ đó (trừ chế độ Tự tạo). */
export const DaoGoal = z.discriminatedUnion("kind", [
  /** Phá đảo giới. */
  z.object({ kind: z.literal("clear"), zoneId: Id }),
  /** Phá đảo giới mà không nhặt đan hồi máu nào. */
  z.object({ kind: z.literal("clearNoHeal"), zoneId: Id }),
  /** Diệt ngần này yêu thú thường trong một trận. */
  z.object({ kind: z.literal("kills"), count: z.number().int().min(1) }),
  /** Đạt cấp này trong một trận. */
  z.object({ kind: z.literal("level"), level: z.number().int().min(1) }),
  /** Sống ngần này giây ở Thiên kiếp vô tận. */
  z.object({ kind: z.literal("endless"), sec: z.number().int().min(1) }),
]);
export type DaoGoal = z.infer<typeof DaoGoal>;

/** Thử thách Đạo tâm (mục 1.8b): hoàn thành nhận Ngộ đạo, bonus nhỏ vĩnh viễn cho tu sĩ đó, có khi kèm danh hiệu. */
export const DaoChallenge = z.object({
  id: Id,
  characterId: Id,
  name: z.string().min(1),
  desc: z.string().min(1),
  goal: DaoGoal,
  reward: z.object({
    insight: z.number().int().min(0),
    stat: z.object({ stat: GearStat, value: z.number().positive() }),
    title: z.string().min(1).optional(),
  }),
});
export type DaoChallenge = z.infer<typeof DaoChallenge>;

/** Huyệt trong Kinh mạch đồ của một tu sĩ: mở một lần bằng điểm thông thạo. */
export const MeridianNode = z.object({
  id: Id,
  name: z.string().min(1),
  requires: z.array(Id),
  /** Số điểm thông thạo để mở. */
  cost: z.number().int().min(1),
  stats: z.array(z.object({ stat: GearStat, value: z.number().positive() })).min(1),
});
export type MeridianNode = z.infer<typeof MeridianNode>;

export const MeridianTree = z.object({
  characterId: Id,
  nodes: z.array(MeridianNode),
});
export type MeridianTree = z.infer<typeof MeridianTree>;

/** Thông thạo: cấp L cần tổng base × L^exponent giây chơi bằng tu sĩ đó. Mỗi cấp 1 điểm. */
export const MasteryRules = z.object({
  base: z.number().positive(),
  exponent: z.number().min(1),
  maxLevel: z.number().int().min(1),
});
export type MasteryRules = z.infer<typeof MasteryRules>;
