import { type Art, burn, slow, stun } from "./attack-arts-kit.ts";
import { upgradesOf } from "./attack-arts.ts";
import type { QualityId } from "./qualities.ts";
import type { ActiveSkill, ElementId, SkillStats } from "./schema.ts";

/**
 * Chiêu riêng của 8 pháp bảo: mặc món nào thì chiêu món đó vào lượt chọn khi lên cấp, nằm ở ô Pháp
 * bảo và không hợp kích. `damage` là sức ở Phàm phẩm, phẩm cao hơn cộng thêm theo ARTIFACT_POWER.
 */
type Relic = Omit<Art, "grade" | "book" | "rare"> & { readonly element: ElementId };

/** % sát thương cộng thêm cho chiêu theo phẩm của pháp bảo; Địa phẩm ngang mức cân bằng gốc. */
export const ARTIFACT_POWER: Readonly<Record<QualityId, number>> = {
  pham: 0,
  linh: 15,
  huyen: 30,
  dia: 45,
  thien: 65,
  tien: 85,
  than: 115,
};

const LIST: readonly Relic[] = [
  // Phi Kiếm Hạp
  {
    id: "van-kiem-xuat-hap",
    element: "kim",
    name: "Vạn Kiếm Xuất Hạp",
    desc: "Mở hạp kiếm, phi kiếm nối nhau lao vào yêu thú gần nhất.",
    kind: "homing",
    fx: "no-kiem-hap",
    body: "kiem-xuat-hap",
    cast: "mo-hap",
    damage: 0.63,
    cooldown: 1.3,
    area: 17,
    amount: 3,
    speed: 430,
    duration: 1.4,
    pierce: 5,
  },
  // Lôi Công Ấn
  {
    id: "ngu-loi-an",
    element: "kim",
    name: "Ngũ Lôi Ấn",
    desc: "Lôi ấn treo giữa trời, năm đạo sét cùng giáng xuống một chỗ.",
    kind: "lightning",
    fx: "ngu-loi-an",
    rider: stun(15, 0.5),
    damage: 0.95,
    cooldown: 1.8,
    area: 66,
  },
  // Hồng Lô
  {
    id: "lo-hoa-thuan-thanh",
    element: "hoa",
    name: "Lô Hỏa Thuần Thanh",
    desc: "Nghiêng lò phun lửa xanh ra trước mặt, yêu thú dính lửa cháy tiếp.",
    kind: "cone",
    fx: "lo-hoa",
    rider: burn(50, 2),
    damage: 1.22,
    cooldown: 1.4,
    area: 125,
  },
  // Tử Kim Hồ Lô
  {
    id: "ho-lo-thu-yeu",
    element: "moc",
    name: "Hồ Lô Thu Yêu",
    desc: "Mở nắp hồ lô hút bầy yêu lại một chỗ rồi luyện bằng khí độc.",
    kind: "vortex",
    fx: "thu-yeu",
    damage: 0.42,
    cooldown: 4.2,
    area: 76,
    duration: 2.4,
    pierce: 99,
  },
  // Chiếu Yêu Kính
  {
    id: "chieu-yeu-than-quang",
    element: "kim",
    aspect: "quang",
    name: "Chiếu Yêu Thần Quang",
    desc: "Gương thần rọi một luồng sáng xuyên bầy, yêu thú bị soi thì chậm lại.",
    kind: "beam",
    fx: "chieu-yeu",
    rider: slow(30, 1.2),
    damage: 1.4,
    cooldown: 1.2,
    area: 210,
  },
  // Linh Lung Tháp
  {
    id: "linh-lung-tran-yeu",
    element: "tho",
    name: "Linh Lung Trấn Yêu",
    desc: "Bảo tháp hóa lớn úp xuống bầy yêu, con sống sót dễ bị choáng.",
    kind: "lightning",
    fx: "thap-tran",
    rider: stun(35, 0.9),
    damage: 1.12,
    cooldown: 2,
    area: 78,
  },
  // Phiên Thiên Ấn
  {
    id: "phien-thien-phuc-dia",
    element: "tho",
    name: "Phiên Thiên Phúc Địa",
    desc: "Ấn lật úp giữa trời rồi nện xuống, mặt đất vỡ tung từng mảng lớn.",
    kind: "explosion",
    fx: "phien-thien",
    damage: 2.03,
    cooldown: 2.4,
    area: 82,
  },
  // Triệu Linh Kỳ
  {
    id: "linh-ho-nhieu-than",
    element: "moc",
    name: "Linh Hồ Nhiễu Thân",
    desc: "Phất cờ gọi linh hồ chạy vòng quanh người, cắn mọi con lại gần.",
    kind: "aura",
    fx: "no-linh-ho",
    body: "linh-ho-chay",
    cast: "phat-ky",
    damage: 0.63,
    cooldown: 3.4,
    area: 84,
    amount: 2,
    speed: 260,
    duration: 2.6,
    pierce: 99,
  },
];

export const ARTIFACT_SKILLS: readonly ActiveSkill[] = LIST.map((s) => {
  const { damage, cooldown, area, amount = 1, speed = 0, duration = 0, pierce = 1, ...rest } = s;
  const base: SkillStats = { damage, cooldown, amount, area, speed, duration, pierce };
  return {
    ...rest,
    base,
    upgrades: upgradesOf(s.kind, base, speed),
    evolved: false,
    artifact: true,
  };
});
