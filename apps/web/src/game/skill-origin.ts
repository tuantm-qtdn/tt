import { GAME_DATA, type PlayerRunStats } from "@tt/shared";

/** Nhãn trên thẻ lên cấp: thần thông hoặc bị động này đến từ đâu; null là gặp ngẫu nhiên. */
export function skillOrigin(
  id: string,
  characterSkill: string,
  stats: Pick<
    PlayerRunStats,
    "startSkills" | "extraSkills" | "poolSkills" | "secrets" | "favoredElement" | "spiritRoot"
  >,
): string | null {
  if (id === characterSkill) return "Chiêu tu sĩ";
  if (stats.startSkills.some((s) => s.id === id)) return "Chiêu chính";
  if (stats.extraSkills.includes(id)) return "Pháp bảo";
  if (stats.poolSkills.includes(id)) return "Chiêu phụ";
  if (stats.secrets.some((s) => s.kind === "passive" && s.passive === id)) return "Bí thuật";
  const element = GAME_DATA.activeSkills.find((s) => s.id === id)?.element;
  if (!element) return null;
  if (element === stats.favoredElement) return "Tâm pháp";
  // Ngũ linh căn hợp mọi hệ, ghi ra thẻ nào cũng giống nhau.
  const root = stats.spiritRoot ?? [];
  return root.length < 5 && root.includes(element) ? "Hợp linh căn" : null;
}
