import type { Character } from "./schema.ts";

/** Tu sĩ (mục 1.8b). Giai đoạn 1 chỉ có Kiếm tu; đủ 10 người ở T28. */
export const CHARACTERS: readonly Character[] = [
  {
    id: "kiem-tu",
    name: "Kiếm tu",
    desc: "Lấy kiếm nhập đạo, phi kiếm tự tìm yêu thú gần nhất.",
    startSkill: "ngu-kiem",
    talent: { kind: "amountPerLevels", every: 10, amount: 1 },
    talentDesc: "Mỗi 10 cấp trong trận +1 phi kiếm.",
    unlock: { kind: "default" },
  },
];
