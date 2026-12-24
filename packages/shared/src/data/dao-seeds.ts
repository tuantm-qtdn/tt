import { z } from "zod";
import { Id } from "./schema.ts";

const pct = z.number().positive().max(100);
const sec = z.number().positive();
const radius = z.number().positive();
/** Phần máu đang có mà yêu thú thường mất; tinh anh và boss gần như không bị. */
const fraction = z.number().positive().max(1);

/**
 * Năng lực của một Đạo chủng. Phần lớn chạy trong trận (apps/web/src/game/sim/dao-seeds.ts);
 * loot, tools, startPicks, choices do computeStats đưa vào chỉ số trận.
 */
export const DaoSeedEffect = z.discriminatedUnion("kind", [
  /** Cứ diệt đủ số yêu thú thì quét một vòng quanh người. */
  z.object({ kind: z.literal("killNova"), every: z.number().int().min(1), radius, fraction }),
  /** Đứng yên thì chịu đòn tốt hơn và hồi máu. */
  z.object({ kind: z.literal("rooted"), afterSec: sec, damageTakenPct: pct, regenPct: pct }),
  /** Định kỳ hút hết linh khí trên đất. */
  z.object({ kind: z.literal("autoMagnet"), everySec: sec }),
  /** Hạ tinh anh thì tăng sát thương một lúc. */
  z.object({ kind: z.literal("eliteFrenzy"), might: pct, sec }),
  /** Trúng đòn khi máu thấp thì miễn mọi sát thương một lúc và hồi máu. */
  z.object({ kind: z.literal("lastStand"), below: fraction, sec, healPct: pct, cooldownSec: sec }),
  /** Rương có cơ hội mở thêm lần nữa. */
  z.object({ kind: z.literal("doubleChest"), chance: pct }),
  /** Yêu thú thường chết có cơ hội nổ; vụ nổ không gây nổ dây chuyền. */
  z.object({ kind: z.literal("corpseBlast"), chance: pct, radius, fraction }),
  /** Định kỳ né trọn một đòn và dịch chuyển ra xa. */
  z.object({ kind: z.literal("blink"), everySec: sec, distance: radius }),
  z.object({
    kind: z.literal("tools"),
    rerolls: z.number().int().min(0),
    banishes: z.number().int().min(0),
  }),
  /** Định kỳ sét đánh yêu thú ngẫu nhiên trên màn hình. */
  z.object({
    kind: z.literal("thunder"),
    everySec: sec,
    bolts: z.number().int().min(1),
    radius,
    fraction,
  }),
  /** Yêu thú ở gần đi chậm lại (boss không bị). */
  z.object({ kind: z.literal("slowAura"), radius, pct }),
  /** Nhân thời gian chờ giữa hai linh đàn. */
  z.object({ kind: z.literal("shrineRush"), waitMult: fraction }),
  /** Không trúng đòn đủ lâu thì tăng sát thương tới khi trúng đòn. */
  z.object({ kind: z.literal("flawless"), afterSec: sec, might: pct }),
  /** Một đòn không lấy quá phần này của sinh lực tối đa. */
  z.object({ kind: z.literal("hitCap"), pct }),
  z.object({
    kind: z.literal("loot"),
    stonesPct: pct,
    herbs: z.number().int().min(0),
  }),
  /** Máu dưới ngưỡng thì tăng sát thương. */
  z.object({ kind: z.literal("bloodRage"), below: fraction, might: pct }),
  z.object({ kind: z.literal("eliteHeal"), healPct: pct }),
  /** Cứ lên đủ số cấp trong trận thì được chọn thêm một lần. */
  z.object({ kind: z.literal("bonusPick"), everyLevels: z.number().int().min(2) }),
  /** Đi liên tục thì để lại vụ nổ dưới chân. */
  z.object({ kind: z.literal("trail"), everySec: sec, radius, fraction }),
  /** Thêm một lần hồi sinh; lần hồi sinh nào cũng quét yêu thú quanh người. */
  z.object({ kind: z.literal("rebirth"), hpPct: pct, radius, fraction }),
  z.object({ kind: z.literal("startPicks"), picks: z.number().int().min(1) }),
  /** Trúng đòn thì giáng lôi quanh người, có hồi chiêu. */
  z.object({ kind: z.literal("retaliate"), cooldownSec: sec, radius, fraction }),
  /** Đòn có vòng báo trước (boss, tinh anh nổ, sét) đánh nhẹ hơn. */
  z.object({ kind: z.literal("telegraphGuard"), pct }),
  z.object({ kind: z.literal("choices"), extra: z.number().int().min(1) }),
]);
export type DaoSeedEffect = z.infer<typeof DaoSeedEffect>;

export const DAO_PATHS = [
  { id: "cong", name: "Công" },
  { id: "thu", name: "Thủ" },
  { id: "duyen", name: "Cơ duyên" },
] as const;
export const DaoPath = z.enum(["cong", "thu", "duyen"]);
export type DaoPath = z.infer<typeof DaoPath>;

/** Đạo chủng: mỗi lần lên đại cảnh giới, người chơi chọn một trong ba, không đổi lại được. */
export const DaoSeed = z.object({
  id: Id,
  /** Mã đại cảnh giới mở nó (Realm.major). */
  major: Id,
  path: DaoPath,
  name: z.string().min(1),
  desc: z.string().min(1),
  /** Hình vật phẩm dùng làm biểu tượng (item-manifest). */
  icon: Id,
  effect: DaoSeedEffect,
});
export type DaoSeed = z.infer<typeof DaoSeed>;

type Def = [id: string, name: string, icon: string, effect: DaoSeedEffect];

/** Ba lựa chọn theo thứ tự Công, Thủ, Cơ duyên của từng đại cảnh giới. */
const TABLE: Record<string, readonly [Def, Def, Def]> = {
  "truc-co": [
    [
      "kiem-y-dao-co",
      "Kiếm Ý Đạo Cơ",
      "thanh-phong-kiem",
      { kind: "killNova", every: 60, radius: 120, fraction: 0.7 },
    ],
    [
      "ban-thach-dao-co",
      "Bàn Thạch Đạo Cơ",
      "bach-ngoc",
      { kind: "rooted", afterSec: 0.8, damageTakenPct: 40, regenPct: 1 },
    ],
    ["dan-khi-dao-co", "Dẫn Khí Đạo Cơ", "tu-linh-dai", { kind: "autoMagnet", everySec: 45 }],
  ],
  "ket-dan": [
    ["sat-dan", "Sát Đan", "huyet-ngoc", { kind: "eliteFrenzy", might: 25, sec: 20 }],
    [
      "ho-dan",
      "Hộ Đan",
      "kim-chung",
      { kind: "lastStand", below: 0.3, sec: 3, healPct: 10, cooldownSec: 120 },
    ],
    ["bao-dan", "Bảo Đan", "tu-kim-ho-lo", { kind: "doubleChest", chance: 30 }],
  ],
  "nguyen-anh": [
    [
      "bao-hon",
      "Bạo Hồn Nguyên Anh",
      "hoa-lien",
      { kind: "corpseBlast", chance: 8, radius: 60, fraction: 0.6 },
    ],
    [
      "xuat-khieu",
      "Nguyên Anh Xuất Khiếu",
      "dap-van-hai",
      { kind: "blink", everySec: 30, distance: 110 },
    ],
    [
      "than-thuc",
      "Thần Thức Nguyên Anh",
      "chieu-yeu-kinh",
      { kind: "tools", rerolls: 2, banishes: 2 },
    ],
  ],
  "hoa-than": [
    [
      "loi-phat",
      "Lôi Phạt Thần Vực",
      "loi-phu",
      { kind: "thunder", everySec: 5, bolts: 4, radius: 30, fraction: 1 },
    ],
    ["han-vuc", "Hàn Băng Thần Vực", "bang-tinh", { kind: "slowAura", radius: 90, pct: 15 }],
    ["linh-dan-vuc", "Linh Đàn Thần Vực", "linh-lung-thap", { kind: "shrineRush", waitMult: 0.5 }],
  ],
  "luyen-hu": [
    ["pha-hu", "Phá Hư", "xich-tieu-kiem", { kind: "flawless", afterSec: 10, might: 20 }],
    ["hu-than", "Hư Thân", "bach-vu-phien", { kind: "hitCap", pct: 60 }],
    ["can-khon-gioi", "Càn Khôn Giới", "long-van-gioi", { kind: "loot", stonesPct: 25, herbs: 2 }],
  ],
  "hop-the": [
    [
      "huyet-chien",
      "Huyết Chiến Pháp Thân",
      "huyet-dao",
      { kind: "bloodRage", below: 0.5, might: 35 },
    ],
    ["bat-tuc", "Sinh Sinh Bất Tức", "tuyet-lien", { kind: "eliteHeal", healPct: 15 }],
    ["cam-ung", "Thiên Nhân Cảm Ứng", "tu-tinh-boi", { kind: "bonusPick", everyLevels: 10 }],
  ],
  "dai-thua": [
    [
      "thua-phong",
      "Thừa Phong Liệt Địa",
      "liet-hoa-hai",
      { kind: "trail", everySec: 1.5, radius: 70, fraction: 0.35 },
    ],
    [
      "luan-hoi",
      "Luân Hồi Đại Thừa",
      "bo-de-chau",
      { kind: "rebirth", hpPct: 20, radius: 160, fraction: 1 },
    ],
    ["thuan-thien", "Thuận Thiên Đại Thừa", "bach-bao", { kind: "startPicks", picks: 2 }],
  ],
  "do-kiep": [
    [
      "kiep-loi",
      "Kiếp Lôi Phản Phệ",
      "phien-thien-an",
      { kind: "retaliate", cooldownSec: 20, radius: 200, fraction: 1 },
    ],
    ["kiep-than", "Độ Kiếp Kim Thân", "long-lan-giap", { kind: "telegraphGuard", pct: 50 }],
    ["thien-dao", "Thiên Đạo Chiếu Mệnh", "tu-vi-dan", { kind: "choices", extra: 1 }],
  ],
};

const vn = (n: number) => n.toLocaleString("vi-VN");
const p100 = (f: number) => `${Math.round(f * 100)}%`;

const loses = (f: number) => (f >= 1 ? "bị diệt ngay" : `mất ${p100(f)} máu đang có`);

/** Mô tả sinh từ số liệu để chỉnh cân bằng không phải sửa chữ. */
function describe(e: DaoSeedEffect): string {
  switch (e.kind) {
    case "killNova":
      return `Cứ diệt ${e.every} yêu thú thì kiếm khí quét quanh người, yêu thú thường ${loses(e.fraction)}.`;
    case "rooted":
      return `Đứng yên ${vn(e.afterSec)} giây trở lên thì nhận ít hơn ${e.damageTakenPct}% sát thương và hồi ${vn(e.regenPct)}% sinh lực mỗi giây.`;
    case "autoMagnet":
      return `Cứ ${e.everySec} giây tự hút hết linh khí trên đất.`;
    case "eliteFrenzy":
      return `Hạ một tinh anh thì sát thương +${e.might}% trong ${e.sec} giây.`;
    case "lastStand":
      return `Trúng đòn mà sinh lực còn dưới ${p100(e.below)} thì miễn mọi sát thương ${e.sec} giây và hồi ${e.healPct}% sinh lực. Hồi chiêu ${e.cooldownSec} giây.`;
    case "doubleChest":
      return `Rương có ${e.chance}% cơ hội nâng thêm một lần nữa.`;
    case "corpseBlast":
      return `Yêu thú thường chết có ${e.chance}% cơ hội nổ, làm yêu thú thường ở gần ${loses(e.fraction)}.`;
    case "blink":
      return `Cứ ${e.everySec} giây né trọn một đòn và dịch chuyển ra xa theo hướng đang đi.`;
    case "tools":
      return `Mỗi trận thêm ${e.rerolls} lượt làm mới và ${e.banishes} lượt cấm.`;
    case "thunder":
      return `Cứ ${e.everySec} giây có ${e.bolts} tia sét đánh yêu thú trên màn hình, diệt ngay yêu thú thường.`;
    case "slowAura":
      return `Yêu thú tới gần đi chậm ${e.pct}%. Boss không bị.`;
    case "shrineRush":
      return `Linh đàn hiện lại nhanh hơn: chỉ chờ ${p100(e.waitMult)} thời gian.`;
    case "flawless":
      return `${e.afterSec} giây không trúng đòn thì sát thương +${e.might}%, giữ tới khi trúng đòn.`;
    case "hitCap":
      return `Một đòn không bao giờ lấy quá ${e.pct}% sinh lực tối đa.`;
    case "loot":
      return `Linh thạch sau trận +${e.stonesPct}%, mỗi trận sống từ 3 phút hái thêm ${e.herbs} thảo dược.`;
    case "bloodRage":
      return `Sinh lực dưới ${p100(e.below)} thì sát thương +${e.might}%.`;
    case "eliteHeal":
      return `Hạ một tinh anh thì hồi ${e.healPct}% sinh lực.`;
    case "bonusPick":
      return `Trong trận, cứ lên ${e.everyLevels} cấp thì được chọn thêm một lần.`;
    case "trail":
      return `Đi liên tục thì cứ ${vn(e.everySec)} giây mặt đất nổ dưới chân, yêu thú thường ${loses(e.fraction)}.`;
    case "rebirth":
      return `Mỗi trận hồi sinh thêm một lần với ${e.hpPct}% sinh lực. Lần hồi sinh nào cũng diệt yêu thú thường quanh người.`;
    case "startPicks":
      return `Vào trận được chọn miễn phí ${e.picks} thần thông hoặc bị động.`;
    case "retaliate":
      return `Trúng đòn thì kiếp lôi giáng quanh người, yêu thú thường ${loses(e.fraction)}. Hồi chiêu ${e.cooldownSec} giây.`;
    case "telegraphGuard":
      return `Đòn có vòng báo trước của boss, tinh anh và thiên kiếp gây ít hơn ${e.pct}% sát thương.`;
    case "choices":
      return `Mỗi lần lên cấp trong trận có thêm ${e.extra} lựa chọn.`;
  }
}

/** 24 Đạo chủng: 8 đại cảnh giới từ Trúc Cơ, mỗi cảnh giới 3 lựa chọn. */
export const DAO_SEEDS: readonly DaoSeed[] = Object.entries(TABLE).flatMap(([major, defs]) =>
  defs.map(([id, name, icon, effect], i) => ({
    id,
    major,
    path: DAO_PATHS[i]?.id ?? "cong",
    name,
    desc: describe(effect),
    icon,
    effect,
  })),
);
