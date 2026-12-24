import { GAME_DATA, type PlayerRunStats } from "@tt/shared";

/** Nhãn trên thẻ lên cấp: thần thông hoặc bị động này đến từ đâu; null là gặp ngẫu nhiên. */
export function skillOrigin(
  id: string,
  characterSkill: string,
  stats: Pick<PlayerRunStats, "startSkills" | "poolSkills" | "secrets" | "favoredElement">,
): string | null {
  if (id === characterSkill) return "Chiêu tu sĩ";
  if (stats.startSkills.some((s) => s.id === id)) return "Chiêu chính";
  if (stats.poolSkills.includes(id)) return "Chiêu phụ";
  if (stats.secrets.some((s) => s.kind === "passive" && s.passive === id)) return "Bí thuật";
  const element = GAME_DATA.activeSkills.find((s) => s.id === id)?.element;
  return element && element === stats.favoredElement ? "Tâm pháp" : null;
}
