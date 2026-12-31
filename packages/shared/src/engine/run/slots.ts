import type { Catalog } from "./catalog.ts";
import type { RunSkillState } from "./state.ts";

/**
 * Ô của một thần thông trong trận. `name` là tên ngắn dưới ô nhỏ. Bốn ô đầu mỗi ô một nguồn; "cong-kich" là các ô cho thần thông hợp
 * kích được, có `maxActiveSkills` ô. Bị động có ô riêng.
 */
export const SKILL_SLOTS = [
  { id: "tu-si", name: "Tu sĩ", full: "Chiêu tu sĩ" },
  { id: "chinh", name: "Chính", full: "Công pháp chính" },
  { id: "phu", name: "Phụ", full: "Công pháp phụ" },
  { id: "phap-bao", name: "P.bảo", full: "Pháp bảo" },
  { id: "cong-kich", name: "Công kích", full: "Công kích" },
] as const;
export type SkillSlot = (typeof SKILL_SLOTS)[number]["id"];
/** Các ô chỉ chứa một chiêu. */
export const SINGLE_SLOTS = SKILL_SLOTS.filter((s) => s.id !== "cong-kich");

type SlotState = Pick<RunSkillState, "artifact" | "unlocked">;

/** Thần thông này nằm ở ô nào; dung hợp rồi vẫn ở ô của thần thông gốc. */
export function skillSlot(id: string, state: SlotState, cat: Catalog): SkillSlot {
  const base = cat.evolvesFrom.get(id) ?? id;
  const skill = cat.actives.get(base);
  if (skill?.innate) return "tu-si";
  if (base === state.artifact) return "phap-bao";
  if (skill?.technique) return state.unlocked?.includes(base) ? "phu" : "chinh";
  return "cong-kich";
}

/** Số thần thông đang có ở một ô. */
export const slotCount = (
  state: SlotState & Pick<RunSkillState, "actives">,
  slot: SkillSlot,
  cat: Catalog,
): number => state.actives.filter((s) => skillSlot(s.id, state, cat) === slot).length;
