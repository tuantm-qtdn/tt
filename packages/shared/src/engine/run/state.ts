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
  /** Thần thông riêng của công pháp (`technique`) được phép vào bảng lên cấp trận này. */
  readonly unlocked?: readonly string[];
}
