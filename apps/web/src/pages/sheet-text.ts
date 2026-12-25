import type { SheetSource, SheetStat } from "@tt/shared";

interface StatInfo {
  name: string;
  /** Khóa trong lưới icon nhỏ. */
  icon: string;
  desc: string;
  unit?: "%" | "/s";
  /** Hiện dấu cộng: chỉ số là phần cộng thêm, không phải giá trị gốc. */
  bonus?: boolean;
}

export const SHEET_STAT_INFO: Readonly<Record<SheetStat, StatInfo>> = {
  hp: { name: "Sinh lực", icon: "stat-hp", desc: "Hết sinh lực thì thua trận." },
  atk: { name: "Công", icon: "stat-atk", desc: "Gốc sát thương của mọi thần thông." },
  armor: { name: "Giáp", icon: "stat-def", desc: "Trừ thẳng vào sát thương mỗi đòn nhận." },
  might: {
    name: "Sát thương",
    icon: "stat-might",
    desc: "Tăng sát thương mọi thần thông.",
    unit: "%",
    bonus: true,
  },
  dodge: { name: "Né", icon: "stat-dodge", desc: "Tỉ lệ né hẳn một đòn, tối đa 60%.", unit: "%" },
  crit: { name: "Bạo kích", icon: "stat-crit", desc: "Tỉ lệ ra đòn bạo kích.", unit: "%" },
  regen: { name: "Hồi máu", icon: "stat-regen", desc: "Sinh lực hồi mỗi giây.", unit: "/s" },
  critDmg: {
    name: "Bạo thương",
    icon: "stat-critDmg",
    desc: "Sát thương của đòn bạo kích so với đòn thường.",
    unit: "%",
  },
  lifesteal: {
    name: "Hút máu",
    icon: "stat-lifesteal",
    desc: "Phần sát thương gây ra hồi thành sinh lực.",
    unit: "%",
  },
  cooldown: {
    name: "Giảm hồi",
    icon: "stat-cooldown",
    desc: "Giảm thời gian chờ giữa hai lần ra chiêu, tối đa 60%.",
    unit: "%",
  },
  moveSpeed: {
    name: "Tốc độ",
    icon: "stat-spd",
    desc: "Tăng tốc độ di chuyển.",
    unit: "%",
    bonus: true,
  },
  area: {
    name: "Diện tích",
    icon: "stat-area",
    desc: "Tăng vùng ảnh hưởng của thần thông.",
    unit: "%",
    bonus: true,
  },
  luck: { name: "Cơ duyên", icon: "stat-luck", desc: "Dễ gặp lựa chọn hiếm khi lên cấp." },
  amount: {
    name: "Số đạn",
    icon: "stat-amount",
    desc: "Thêm đạn cho mỗi lần ra chiêu.",
    bonus: true,
  },
  magnet: {
    name: "Tầm hút",
    icon: "stat-magnet",
    desc: "Tăng khoảng cách hút linh khí.",
    unit: "%",
    bonus: true,
  },
  duration: {
    name: "Thời lượng",
    icon: "stat-duration",
    desc: "Thần thông tồn tại lâu hơn.",
    unit: "%",
    bonus: true,
  },
  growth: {
    name: "Linh khí",
    icon: "stat-growth",
    desc: "Tăng linh khí nhận được trong trận.",
    unit: "%",
    bonus: true,
  },
};

export const SOURCE_NAME: Readonly<Record<SheetSource, string>> = {
  realm: "Cảnh giới",
  gear: "Trang bị",
  techniques: "Công pháp",
  meridians: "Kinh mạch",
  daoTam: "Đạo tâm",
  meta: "Linh mạch",
  buffs: "Đan dược, tâm ma",
  tier: "Bậc tu sĩ",
  root: "Linh căn",
  talent: "Thiên phú",
  pets: "Linh sủng",
  legendary: "Vũ khí truyền thuyết",
};

const num = (v: number) => (Math.round(v * 10) / 10).toLocaleString("vi-VN");

export function fmtSheet(stat: SheetStat, v: number): string {
  const { unit = "", bonus } = SHEET_STAT_INFO[stat];
  return `${bonus && v > 0 ? "+" : ""}${num(v)}${unit}`;
}

/** Phần một nguồn góp vào, luôn có dấu. */
export const fmtPart = (stat: SheetStat, v: number): string =>
  `${v > 0 ? "+" : ""}${num(v)}${SHEET_STAT_INFO[stat].unit ?? ""}`;
