import {
  cultivationMultOf,
  difficultyOf,
  type ModeRules,
  QUALITIES,
  type RunMode,
  type Tempo,
} from "@tt/shared";

export const MODES: readonly {
  id: RunMode;
  name: string;
  /** Tên vừa một ô trong hàng năm chế độ. */
  short: string;
  desc: string;
  /** Mã hình trong lưới vật phẩm. */
  icon: string;
}[] = [
  {
    id: "thuong",
    icon: "xich-tieu-kiem",
    name: "Lịch luyện",
    short: "Lịch luyện",
    desc: "Chế độ chính: sống hết giờ rồi hạ boss.",
  },
  {
    id: "leo-thap",
    icon: "linh-lung-thap",
    name: "Leo tháp",
    short: "Leo tháp",
    desc: "Leo liền một mạch từ tầng 1, càng cao càng khó, thua mới dừng. Diệt hết yêu thú để lên tầng, giữa đường chọn cửa: mỗi cửa một luật, một phần thưởng. Tầng số 5 có boss, tầng số 10 có boss tinh anh. Qua tầng nhận Tháp ấn để nâng Tháp đồ, cây sức mạnh chỉ dùng trong tháp.",
  },
  {
    id: "vo-tan",
    icon: "phien-thien-an",
    name: "Vô tận",
    short: "Vô tận",
    desc: "Thiên kiếp vô tận: sống càng lâu càng tốt, cứ 10 phút có một boss mạnh hơn.",
  },
  {
    id: "ngay",
    icon: "hoang-phu",
    name: "Thử thách ngày",
    short: "Mỗi ngày",
    desc: "Cùng một thử thách cả ngày, lần đầu thưởng gấp rưỡi.",
  },
  {
    id: "tu-tao",
    icon: "dong-lo",
    name: "Tự tạo",
    short: "Tự tạo",
    desc: "Tự chỉnh để luyện tập, không có thưởng.",
  },
];

/** Tên chế độ hoặc bậc độ khó. */
export const modeName = (id: string): string =>
  MODES.find((m) => m.id === id)?.name ?? difficultyOf(id)?.name ?? id;

/** Hệ số, viết với dấu phẩy: ×0,6. */
export const times = (v: number) => `×${(Math.round(v * 100) / 100).toLocaleString("vi-VN")}`;

/** Các dòng mô tả quy tắc khác Lịch luyện. */
export function rulesText(r: ModeRules): string[] {
  const out: string[] = [];
  if (r.hpMult !== 1) out.push(`Máu yêu thú ${times(r.hpMult)}`);
  if (r.damageMult !== 1) out.push(`Sát thương yêu thú ${times(r.damageMult)}`);
  if (r.speedMult !== 1) out.push(`Tốc độ yêu thú ${times(r.speedMult)}`);
  if (r.densityMult !== 1) out.push(`Mật độ ${times(r.densityMult)}`);
  if (r.eliteExtra > 0) out.push(`Mỗi đợt thêm ${r.eliteExtra} tinh anh`);
  if (r.bossCooldownMult < 1)
    out.push(`Boss ra đòn nhanh hơn ${Math.round((1 / r.bossCooldownMult - 1) * 100)}%`);
  if (r.endless) out.push("Không giới hạn thời gian");
  else if (r.durationSec !== null) out.push(`${Math.round(r.durationSec / 60)} phút`);
  if (r.rewardMult === 0) out.push("Không thưởng");
  else if (r.rewardMult !== 1) out.push(`Thưởng ${times(r.rewardMult)}`);
  const exp = cultivationMultOf(r);
  if (exp !== r.rewardMult) out.push(`Tu vi ${times(exp)}`);
  if (r.lootLuck > 0) out.push(`Cơ duyên khi rơi đồ +${r.lootLuck}`);
  const min = QUALITIES.find((q) => q.id === r.minQuality);
  if (min && min.tier > 1) out.push(`Trang bị rơi từ ${min.name} trở lên`);
  if (r.itemLevelBonus > 0) out.push(`Cấp đồ rơi tối đa +${r.itemLevelBonus}`);
  return out;
}

const vi = (v: number) => v.toLocaleString("vi-VN");

/** Một dòng nói rõ một bậc tốc độ làm gì. */
export function tempoText(t: Tempo): string {
  if (t.rate === 1) return "×1: tốc độ thường.";
  return `×${vi(t.rate)}: yêu thú ra nhanh gấp ${vi(t.rate)}, đi nhanh thêm ${Math.round((t.monsterSpeed - 1) * 100)}%; bù cho bạn ${t.damagePct}% sát thương, ${t.moveSpeedPct}% tốc chạy.`;
}
