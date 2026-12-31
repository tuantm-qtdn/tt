import { type Art, burn, slow, stun } from "./attack-arts-kit.ts";
import { upgradesOf } from "./attack-arts.ts";
import type { ActiveSkill, ElementId, SkillStats } from "./schema.ts";

/**
 * Chiêu bản mệnh của 13 tu sĩ: chỉ tu sĩ đó có, nằm ở ô Tu sĩ và không hợp kích. `damage` dò bằng
 * `pnpm --filter @tt/web do-chieu --do <mã>`.
 */
type Signature = Omit<Art, "grade" | "book" | "rare"> & { readonly element: ElementId };

const LIST: readonly Signature[] = [
  // Kiếm tu
  {
    id: "that-tinh-kiem-tran",
    element: "kim",
    name: "Thất Tinh Kiếm Trận",
    desc: "Kiếm sao kết trận xoay quanh người, ai lại gần đều bị chém.",
    kind: "aura",
    fx: "no-that-tinh",
    body: "that-tinh-kiem",
    damage: 1.2,
    cooldown: 3,
    area: 74,
    amount: 3,
    speed: 300,
    duration: 2.6,
    pierce: 99,
  },
  // Hỏa pháp tu
  {
    id: "chu-tuoc-vu",
    element: "hoa",
    name: "Chu Tước Hỏa Vũ",
    desc: "Chu Tước lửa từ trời bổ xuống bầy yêu, để lại lửa cháy.",
    kind: "lightning",
    fx: "chu-tuoc-vu",
    rider: burn(40, 2),
    damage: 1.6,
    cooldown: 1.8,
    area: 46,
    amount: 2,
  },
  // Thể tu
  {
    id: "tran-nhac-quyen",
    element: "tho",
    name: "Trấn Nhạc Thần Quyền",
    desc: "Nện quyền xuống đám gần nhất, măng đá trồi lên, có thể làm choáng.",
    kind: "explosion",
    fx: "tran-nhac",
    rider: stun(15, 0.6),
    damage: 2.2,
    cooldown: 1,
    area: 62,
  },
  // Lôi tu
  {
    id: "tu-dien-cuong-long",
    element: "kim",
    name: "Tử Điện Cuồng Long",
    desc: "Tử điện hóa rồng, nhảy từ con này sang con khác.",
    kind: "chain",
    fx: "no-tu-dien",
    damage: 2.6,
    cooldown: 1,
    area: 150,
    amount: 7,
  },
  // Phù tu
  {
    id: "truy-hon-phu",
    element: "hoa",
    name: "Truy Hồn Phù",
    desc: "Oan hồn dán phù tự đuổi theo yêu thú, dính vào là bốc cháy.",
    kind: "homing",
    fx: "no-truy-hon",
    body: "truy-hon-phu",
    rider: burn(50, 2),
    damage: 1.3,
    cooldown: 1.1,
    area: 14,
    amount: 2,
    speed: 330,
    duration: 1.8,
    pierce: 3,
  },
  // Trận tu
  {
    id: "bat-quai-me-tran",
    element: "tho",
    name: "Bát Quái Mê Trận",
    desc: "Mở trận bát quái giữa bầy yêu, hút chúng vào giữa rồi nghiền nát.",
    kind: "vortex",
    fx: "bat-quai-tran",
    damage: 1,
    cooldown: 4,
    area: 74,
    duration: 2.5,
    pierce: 99,
  },
  // Đan tu
  {
    id: "bach-doc-chuong",
    element: "moc",
    name: "Bách Độc Chướng",
    desc: "Hai rắn độc bằng khói quấn quanh người, càng đứng lâu càng ngấm.",
    kind: "aura",
    fx: "bach-doc-chuong",
    rider: burn(40, 2),
    damage: 1.5,
    cooldown: 2.5,
    area: 92,
    duration: 2.5,
    pierce: 99,
  },
  // Ngự thú sư
  {
    id: "trieu-thanh-loan",
    element: "moc",
    name: "Triệu Thanh Loan",
    desc: "Gọi Thanh Loan theo chủ, sà xuống mổ yêu thú.",
    kind: "summon",
    fx: null,
    hit: "no-thanh-loan",
    damage: 1.2,
    cooldown: 0.9,
    area: 30,
    speed: 170,
  },
  // Phật tu
  {
    id: "nhu-lai-chuong",
    element: "kim",
    aspect: "quang",
    name: "Như Lai Thần Chưởng",
    desc: "Phật chưởng vàng từ trời ấn xuống giữa bầy yêu.",
    kind: "lightning",
    fx: "nhu-lai-chuong",
    damage: 2,
    cooldown: 1.8,
    area: 60,
  },
  // Ma tu
  {
    id: "phe-huyet-tram",
    element: "thuy",
    aspect: "am",
    name: "Phệ Huyết Trảm",
    desc: "Vung huyết đao răng cưa, xé nát mọi thứ trước mặt.",
    kind: "cone",
    fx: "phe-huyet",
    damage: 2.2,
    cooldown: 0.8,
    area: 120,
  },
  // Thủy tu
  {
    id: "thuong-lang-quyet",
    element: "thuy",
    name: "Thương Lãng Quyết",
    desc: "Đẩy một đợt sóng dữ về phía trước, yêu thú trúng sóng bị chậm lại.",
    kind: "beam",
    fx: "thuong-lang",
    rider: slow(25, 1),
    damage: 2.2,
    cooldown: 1,
    area: 190,
  },
  // Băng tu
  {
    id: "cuc-han-bang-hoan",
    element: "thuy",
    name: "Cực Hàn Băng Hoàn",
    desc: "Băng trồi thành vòng quanh người rồi vỡ tung, làm chậm cả bầy.",
    kind: "aura",
    fx: "cuc-han",
    rider: slow(45, 1.6),
    damage: 2.6,
    cooldown: 1.1,
    area: 110,
    duration: 0.2,
    pierce: 99,
  },
  // Hỗn Độn tu
  {
    id: "thai-so-tinh-van",
    element: "tho",
    aspect: "hon-don",
    name: "Thái Sơ Tinh Vẫn",
    desc: "Ném tinh cầu thuở sơ khai, chạm yêu thú thì vỡ tung cả một vùng.",
    kind: "explosion",
    fx: "no-thai-so",
    body: "thai-so-tinh",
    damage: 2.4,
    cooldown: 1.6,
    area: 74,
    speed: 260,
  },
];

export const SIGNATURE_SKILLS: readonly ActiveSkill[] = LIST.map((s) => {
  const { damage, cooldown, area, amount = 1, speed = 0, duration = 0, pierce = 1, ...rest } = s;
  const base: SkillStats = { damage, cooldown, amount, area, speed, duration, pierce };
  return { ...rest, base, upgrades: upgradesOf(s.kind, base, speed), evolved: false, innate: true };
});
