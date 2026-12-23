import type { ModeRules, RunMode } from "@tt/shared";

export const MODES: readonly {
  id: RunMode;
  name: string;
  desc: string;
  /** Mã hình trong lưới vật phẩm. */
  icon: string;
}[] = [
  {
    id: "thuong",
    icon: "xich-tieu-kiem",
    name: "Lịch luyện",
    desc: "Chế độ chính: sống hết giờ rồi hạ boss.",
  },
  {
    id: "leo-thap",
    icon: "linh-lung-thap",
    name: "Leo tháp",
    desc: "Diệt hết yêu thú để lên tầng. Tầng 5 có boss, tầng 10 có boss tinh anh.",
  },
  {
    id: "tam-ma",
    icon: "huyet-phu",
    name: "Tâm ma",
    desc: "Giới đã phá đảo: yêu thú mạnh gấp đôi, thưởng gấp đôi.",
  },
  {
    id: "vo-tan",
    icon: "phien-thien-an",
    name: "Vô tận",
    desc: "Thiên kiếp vô tận: không giới hạn giờ, sống càng lâu càng tốt.",
  },
  {
    id: "ngay",
    icon: "hoang-phu",
    name: "Thử thách ngày",
    desc: "Cùng một thử thách cả ngày, lần đầu thưởng gấp rưỡi.",
  },
  {
    id: "tu-tao",
    icon: "dong-lo",
    name: "Tự tạo",
    desc: "Tự chỉnh để luyện tập, không có thưởng.",
  },
];

const x = (v: number) => `×${(Math.round(v * 100) / 100).toLocaleString("vi-VN")}`;

/** Các dòng mô tả quy tắc khác Lịch luyện. */
export function rulesText(r: ModeRules): string[] {
  const out: string[] = [];
  if (r.hpMult !== 1) out.push(`Máu yêu thú ${x(r.hpMult)}`);
  if (r.damageMult !== 1) out.push(`Sát thương yêu thú ${x(r.damageMult)}`);
  if (r.speedMult !== 1) out.push(`Tốc độ yêu thú ${x(r.speedMult)}`);
  if (r.densityMult !== 1) out.push(`Mật độ ${x(r.densityMult)}`);
  if (r.endless) out.push("Không giới hạn thời gian");
  else if (r.durationSec !== null) out.push(`${Math.round(r.durationSec / 60)} phút`);
  if (r.rewardMult === 0) out.push("Không thưởng");
  else if (r.rewardMult !== 1) out.push(`Thưởng ${x(r.rewardMult)}`);
  return out;
}
