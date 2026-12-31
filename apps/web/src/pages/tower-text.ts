import { TOWER, type TowerNode, type TowerNodeKind } from "@tt/shared";

/** Hiệu ứng một nút Tháp đồ ở `level` cấp (0 thì trả chuỗi rỗng). */
export function towerEffectText({ effect: e }: TowerNode, level: number): string {
  if (level <= 0) return "";
  const v = (e.perLevel * level).toLocaleString("vi-VN");
  switch (e.kind) {
    case "might":
      return `+${v}% Công trong tháp`;
    case "bossDamage":
      return `+${v}% sát thương lên tinh anh và boss tháp`;
    case "cooldown":
      return `Thần thông hồi nhanh hơn ${v}%`;
    case "bossCut":
      return `Boss tháp ra trận mất sẵn ${v}% máu`;
    case "maxHp":
      return `+${v}% sinh lực tối đa trong tháp`;
    case "rest":
      return `Qua mỗi tầng hồi thêm ${v}% sinh lực`;
    case "guard":
      return `Giảm ${v}% sát thương phải nhận trong tháp`;
    case "revive":
      return `Hồi sinh một lần với ${v}% sinh lực`;
    case "startPicks":
      return `Vào tháp được chọn ngay ${v} thần thông`;
    case "rerolls":
      return `+${v} lượt làm mới mỗi lượt leo`;
    case "seals":
      return `Nhận thêm ${v}% Tháp ấn`;
    case "skipChance":
      return `Cửa Phi Thăng hiện ra ${(TOWER.skip.chance + e.perLevel * level).toLocaleString("vi-VN")}% số lần chọn cửa`;
    case "skipFloors":
      return `Cửa Phi Thăng bỏ qua ${(TOWER.skip.floors + e.perLevel * level).toLocaleString("vi-VN")} tầng`;
  }
}

const ICONS: Partial<Record<TowerNodeKind, string>> = {
  might: "stat-might",
  bossDamage: "stat-atk",
  cooldown: "stat-cooldown",
  maxHp: "stat-hp",
  rest: "stat-regen",
  guard: "stat-def",
  seals: "thap-an",
};
const GLYPHS: Partial<Record<TowerNodeKind, string>> = {
  bossCut: "▼",
  revive: "✚",
  startPicks: "»",
  rerolls: "↻",
  skipChance: "⇑",
  skipFloors: "⇈",
};
/** Hình trên nút; loại không có hình thì dùng ký tự. */
export const towerIcon = (n: TowerNode): string => ICONS[n.effect.kind] ?? "";
export const towerGlyph = (n: TowerNode): string => GLYPHS[n.effect.kind] ?? "";
