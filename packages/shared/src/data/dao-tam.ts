import { CHARACTERS } from "./characters.ts";
import type { DaoChallenge, GearStat } from "./schema.ts";

/** Giới gắn với từng tu sĩ cho thử thách "phá đảo không nhặt đan", và chỉ số thưởng riêng. */
const THEME: Record<string, { zoneId: string; stat: GearStat; value: number; title: string }> = {
  "kiem-tu": { zoneId: "co-chien-truong", stat: "crit", value: 3, title: "Kiếm Tiên" },
  "hoa-phap-tu": { zoneId: "hoa-diem-son", stat: "area", value: 8, title: "Hỏa Thần" },
  "the-tu": { zoneId: "han-bang-coc", stat: "hpPct", value: 8, title: "Bất Hoại Kim Thân" },
  "loi-tu": { zoneId: "loi-vuc", stat: "cooldown", value: 4, title: "Lôi Tôn" },
  "phu-tu": { zoneId: "van-doc-trach", stat: "might", value: 6, title: "Phù Thánh" },
  "tran-tu": {
    zoneId: "hu-khong-loan-luu",
    stat: "duration",
    value: 10,
    title: "Trận Đạo Tông Sư",
  },
  "dan-tu": { zoneId: "van-doc-trach", stat: "regen", value: 1, title: "Đan Thánh" },
  "ngu-thu-su": { zoneId: "han-bang-coc", stat: "might", value: 6, title: "Vạn Thú Chi Chủ" },
  "phat-tu": { zoneId: "huyet-hai", stat: "def", value: 5, title: "Kim Cang Bồ Tát" },
  "ma-tu": { zoneId: "thien-kiep-dai", stat: "lifesteal", value: 1, title: "Huyết Ma Tổ" },
  "thuy-tu": { zoneId: "huyet-hai", stat: "cooldown", value: 4, title: "Thủy Thần" },
  "bang-tu": { zoneId: "hoa-diem-son", stat: "critDmg", value: 12, title: "Băng Phách Tiên" },
  "hon-don-tu": { zoneId: "hon-don-hai", stat: "might", value: 7, title: "Hồng Mông Thủy Tổ" },
};
const DEFAULT_THEME = {
  zoneId: "hoa-diem-son",
  stat: "might" as GearStat,
  value: 5,
  title: "Đạo Tôn",
};

const zoneName: Record<string, string> = {
  "van-doc-trach": "Vạn Độc Trạch",
  "hoa-diem-son": "Hỏa Diễm Sơn",
  "han-bang-coc": "Hàn Băng Cốc",
  "co-chien-truong": "Cổ Chiến Trường",
  "huyet-hai": "Huyết Hải",
  "loi-vuc": "Lôi Vực",
  "hu-khong-loan-luu": "Hư Không Loạn Lưu",
  "thien-kiep-dai": "Thiên Kiếp Đài",
  "hon-don-hai": "Hỗn Độn Hải",
};

/** 5 thử thách Đạo tâm cho mỗi tu sĩ: 65 thử thách. */
export const DAO_TAM: readonly DaoChallenge[] = CHARACTERS.flatMap((c) => {
  const t = THEME[c.id] ?? DEFAULT_THEME;
  const id = (n: string) => `${c.id}-${n}`;
  return [
    {
      id: id("nhap-mon"),
      characterId: c.id,
      name: "Nhập môn",
      desc: `Phá đảo Thanh Vân Sơn bằng ${c.name}.`,
      goal: { kind: "clear", zoneId: "thanh-van-son" },
      reward: { insight: 20, stat: { stat: "hp", value: 15 } },
    },
    {
      id: id("bach-chien"),
      characterId: c.id,
      name: "Bách chiến",
      desc: "Diệt 3000 yêu thú trong một trận.",
      goal: { kind: "kills", count: 3000 },
      reward: { insight: 30, stat: { stat: "atk", value: 2 } },
    },
    {
      id: id("thong-huyen"),
      characterId: c.id,
      name: "Thông huyền",
      desc: "Đạt cấp 40 trong một trận.",
      goal: { kind: "level", level: 40 },
      reward: { insight: 40, stat: { stat: "crit", value: 1 } },
    },
    {
      id: id("tinh-tam"),
      characterId: c.id,
      name: "Tĩnh tâm",
      desc: `Phá đảo ${zoneName[t.zoneId] ?? t.zoneId} mà không nhặt đan hồi máu.`,
      goal: { kind: "clearNoHeal", zoneId: t.zoneId },
      reward: { insight: 80, stat: { stat: t.stat, value: t.value } },
    },
    {
      id: id("bat-diet"),
      characterId: c.id,
      name: "Bất diệt",
      desc: "Sống 20 phút ở Thiên kiếp vô tận.",
      goal: { kind: "endless", sec: 1200 },
      reward: { insight: 100, stat: { stat: "hpPct", value: 5 }, title: t.title },
    },
  ];
});
