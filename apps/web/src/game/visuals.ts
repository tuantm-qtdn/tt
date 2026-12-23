import type { ActiveSkill, ElementId } from "@tt/shared";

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

export const ELEMENT_TINT: Readonly<Record<ElementId, number>> = {
  kim: 0xf3d98b,
  moc: 0x7cc048,
  thuy: 0x58b4ec,
  hoa: 0xf2701f,
  tho: 0xb88a52,
};

/** Hình đạn có xoay theo hướng bay không (vòng tròn thì không cần). */
export function rotates(texture: string): boolean {
  return texture === "proj-sword" || texture === "proj-water";
}
