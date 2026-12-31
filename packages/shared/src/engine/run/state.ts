import type { ElementId } from "../../data/schema.ts";

/** Trạng thái thần thông trong một trận. Engine không sửa tại chỗ, mọi hàm trả bản mới. */
export interface OwnedSkill {
  readonly id: string;
  readonly level: number;
}

export interface RunSkillState {
  readonly actives: readonly OwnedSkill[];
  readonly passives: readonly OwnedSkill[];
  /** Id đã bị cấm, không xuất hiện lại trong trận. */
  readonly banished: readonly string[];
  readonly rerollsLeft: number;
  readonly banishesLeft: number;
  /** Cơ duyên trong trận (gốc + bị động). */
  readonly luck: number;
  /** Thêm lựa chọn mỗi lần lên cấp (Linh mạch). */
  readonly extraChoices?: number;
  /** Thần thông của pháp bảo đang mặc, có ô riêng. */
  readonly artifact?: string | undefined;
  /** Thần thông của công pháp phụ tu: dễ gặp khi lên cấp, nhưng cả trận chỉ nhận được một. */
  readonly unlocked?: readonly string[];
  /** Hệ của tâm pháp: thần thông hệ này dễ gặp hơn. */
  readonly favoredElement?: ElementId | null;
  /** Linh căn: thần thông cùng hệ dễ gặp hơn, càng ít hệ càng rõ. */
  readonly spiritRoot?: readonly ElementId[];
}
