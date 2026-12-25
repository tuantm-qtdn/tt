import { type ActiveSkill, combatElement, type CombatElement, type ElementId } from "@tt/shared";

/**
 * Hình đạn cho từng thần thông. Mặc định suy ra từ kiểu đòn và hệ, nên thêm thần thông mới
 * cùng kiểu không cần sửa file này; chỉ thêm vào OVERRIDES khi muốn hình riêng.
 */
const OVERRIDES: Readonly<Record<string, string>> = {
  "hoa-cau": "proj-fire",
  "tam-muoi-chan-hoa": "proj-fire",
  "bao-pha-phu": "proj-talisman",
};

const BY_ELEMENT: Readonly<Record<ElementId, string>> = {
  kim: "proj-sword",
  moc: "proj-leaf",
  thuy: "proj-water",
  hoa: "proj-fire",
  tho: "proj-orb",
};

export function projectileTexture(skill: ActiveSkill): string {
  const o = OVERRIDES[skill.id];
  if (o) return o;
  if (skill.kind === "arc") return skill.element === "moc" ? "proj-pill" : "proj-talisman";
  return BY_ELEMENT[skill.element];
}

/** Hình linh thú theo thần thông triệu hồi. */
export const summonTexture = (skill: ActiveSkill): string =>
  skill.id === "cuu-vi-thien-ho" ? "cuu-vi-ho" : "linh-ho";

export const ELEMENT_TINT: Readonly<Record<CombatElement, number>> = {
  kim: 0xf3d98b,
  moc: 0x7cc048,
  thuy: 0x58b4ec,
  hoa: 0xf2701f,
  tho: 0xb88a52,
  quang: 0xffe9a3,
  am: 0xa05ae0,
  "hon-don": 0xe07ad6,
};
export const skillTint = (skill: ActiveSkill): number => ELEMENT_TINT[combatElement(skill)];
