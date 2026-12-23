import type { ActiveSkill, SkillStats } from "../data/schema.ts";

const KEYS = ["damage", "cooldown", "amount", "area", "speed", "duration", "pierce"] as const;

/** Chỉ số của thần thông ở cấp `level` (1 là cấp vừa nhận): base cộng dồn upgrades. */
export function skillStatsAt(skill: ActiveSkill, level: number): SkillStats {
  const max = skill.upgrades.length + 1;
  if (!Number.isInteger(level) || level < 1 || level > max) {
    throw new RangeError(`${skill.id}: cấp ${level} ngoài khoảng 1..${max}`);
  }
  const out: SkillStats = { ...skill.base };
  for (const delta of skill.upgrades.slice(0, level - 1)) {
    for (const k of KEYS) out[k] += delta[k] ?? 0;
  }
  // Cộng số thực nhiều lần sinh đuôi 0.30000000000000004; làm tròn 6 chữ số.
  for (const k of KEYS) out[k] = Math.round(out[k] * 1e6) / 1e6;
  return out;
}
