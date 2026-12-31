import type { AspectId, RareScroll, SkillKind, SkillRider, TechniqueGrade } from "./schema.ts";

/** Một chiêu cùng công pháp dạy nó. */
export interface Art {
  /** Mã thần thông; mã công pháp là `<id>-quyet`. */
  id: string;
  /** Hệ ngoài ngũ hành của chiêu và công pháp. */
  aspect?: AspectId;
  grade: TechniqueGrade;
  /** Quyển vô cùng hiếm: chỉ boss rơi, theo RARE_SCROLLS. */
  rare?: RareScroll;
  /** Tên thần thông và tên công pháp. */
  name: string;
  book: string;
  desc: string;
  kind: SkillKind;
  /** Hiệu ứng trong FX_MANIFEST; linh thú tự có hình nên bỏ trống được. */
  fx: string | null;
  body?: string;
  hit?: string;
  cast?: string;
  rider?: SkillRider;
  damage: number;
  cooldown: number;
  area: number;
  amount?: number;
  speed?: number;
  duration?: number;
  pierce?: number;
}

export const slow = (pct: number, sec: number): SkillRider => ({ kind: "slow", pct, sec });
export const stun = (chance: number, sec: number): SkillRider => ({ kind: "stun", chance, sec });
export const burn = (pct: number, sec: number): SkillRider => ({ kind: "burn", pct, sec });
