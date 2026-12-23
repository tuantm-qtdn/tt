import type { Character } from "./schema.ts";

/** Tu sĩ (mục 1.8b). Có sẵn Kiếm tu và Hỏa pháp tu; đủ 10 người ở T28. */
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
  {
    id: "hoa-phap-tu",
    name: "Hỏa pháp tu",
    desc: "Luyện chân hỏa, cầu lửa nổ thành vùng giữa bầy yêu thú.",
    startSkill: "hoa-cau",
    talent: { kind: "stat", stat: "area", value: 20 },
    talentDesc: "Diện tích +20%.",
    unlock: { kind: "default" },
  },
];
