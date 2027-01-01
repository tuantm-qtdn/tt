import type {
  AspectId,
  Boss,
  ElementId,
  EliteTrait,
  Monster,
  Zone,
  ZoneMechanic,
} from "./schema.ts";
import { BOSS_SPECIALS } from "./boss-moves.ts";
import { zoneDamageScale, zoneHpScale } from "./ladder.ts";
import { realmLevelOf } from "./realms.ts";
import { WAVE_CURVE } from "./wave-curve.ts";

/**
 * Giới 2 đến 9 (mục 1.8) và các giới nhánh ở cảnh giới cao. Mỗi giới 5 yêu thú thường, 2 tinh anh, 1 boss; số liệu sinh từ khuôn của
 * Thanh Vân Sơn nhân hệ số theo cảnh giới mở giới, để giới mới khó tương xứng với tu sĩ vừa đủ cảnh giới.
 * Mã yêu thú và mã giới trùng với apps/web/src/game/zone-sprites.ts.
 */

/** Vai trò yêu thú thường: khuôn chỉ số lấy theo Thanh Vân Sơn. */
type Role = "swarm" | "runner" | "basic" | "hunter" | "brute";
const ROLE: Record<Role, Omit<Monster, "id" | "name" | "tier" | "element">> = {
  swarm: { hp: 8, damage: 4, def: 0, speed: 56, radius: 10, xp: 1 },
  runner: { hp: 6, damage: 3, def: 0, speed: 88, radius: 8, xp: 1 },
  basic: { hp: 22, damage: 6, def: 2, speed: 72, radius: 10, xp: 2 },
  hunter: { hp: 30, damage: 8, def: 2, speed: 104, radius: 12, xp: 3 },
  brute: { hp: 70, damage: 10, def: 8, speed: 40, radius: 16, xp: 5 },
};
const ELITE_A = { hp: 900, damage: 14, def: 6, speed: 84, radius: 20, xp: 40 };
const ELITE_B = { hp: 4000, damage: 18, def: 10, speed: 44, radius: 24, xp: 60 };
const BOSS = { hp: 45000, damage: 24, def: 12, speed: 52, radius: 36, xp: 0 };

interface Spec {
  id: string;
  name: string;
  element: ElementId;
  /** Hệ của cả giới khi khắc chế, trừ yêu thú ghi hệ riêng. `element` vẫn là hệ của đồ rơi. */
  aspect?: AspectId;
  tier: number;
  unlockRealm: number;
  durationSec: number;
  mechanicDesc: string;
  mechanic: ZoneMechanic;
  /** 5 yêu thú thường theo thứ tự vai trò swarm, runner, basic, hunter, brute. */
  monsters: [string, string, ElementId?][];
  elites: [[string, string], [string, string]];
  eliteTraits: [EliteTrait[], EliteTrait[], EliteTrait[]];
  /** Nhân sát thương riêng của tinh anh giới này; bỏ trống là 1. */
  eliteDamage?: number;
  boss: [string, string];
  branch?: true;
}

const ROLES: Role[] = ["swarm", "runner", "basic", "hunter", "brute"];

const SPECS: Spec[] = [
  {
    id: "van-doc-trach",
    name: "Vạn Độc Trạch",
    element: "moc",
    tier: 2,
    unlockRealm: realmLevelOf("truc-co", 1),
    durationSec: 900,
    mechanicDesc: "Vũng độc trừ máu khi đứng lâu.",
    mechanic: { kind: "poisonPools", count: 5, radius: 44, graceSec: 1, dps: 0.03, lifeSec: 14 },
    monsters: [
      ["muoi-yeu", "Muỗi yêu"],
      ["doc-thiem", "Độc thiềm"],
      ["thuy-xa", "Thủy xà", "thuy"],
      ["nam-doc", "Nấm độc"],
      ["bun-thi", "Bùn thi", "tho"],
    ],
    elites: [
      ["thiem-vuong", "Bích Nhãn Thiềm Vương"],
      ["nam-mau", "Vạn Độc Nấm Mẫu"],
    ],
    eliteTraits: [["fast"], ["shield", "explode"], ["split"]],
    boss: ["doc-long", "Độc Long"],
  },
  {
    id: "hoa-diem-son",
    name: "Hỏa Diễm Sơn",
    element: "hoa",
    tier: 3,
    unlockRealm: realmLevelOf("ket-dan", 1),
    durationSec: 900,
    mechanicDesc: "Dung nham phun theo vùng, có vòng báo trước.",
    mechanic: { kind: "lava", everySec: 4, count: 3, radius: 48, delay: 1.4, damage: 0.18 },
    monsters: [
      ["hoa-buc", "Hỏa bức"],
      ["dia-nguc-khuyen", "Địa ngục khuyển"],
      ["hoa-giai", "Hỏa giải", "thuy"],
      ["hoa-xa-nhan", "Hỏa xà nhân"],
      ["hoa-linh", "Hỏa linh"],
    ],
    elites: [
      ["viem-khuyen-vuong", "Viêm Khuyển Vương"],
      ["dung-nham-giai", "Dung Nham Cự Giải"],
    ],
    eliteTraits: [["fast", "explode"], ["shield"], ["explode"]],
    boss: ["xich-diem-ma-vuong", "Xích Diễm Ma Vương"],
  },
  {
    id: "han-bang-coc",
    name: "Hàn Băng Cốc",
    element: "thuy",
    tier: 4,
    unlockRealm: realmLevelOf("nguyen-anh", 1),
    durationSec: 900,
    mechanicDesc: "Mặt băng trơn, di chuyển có quán tính.",
    mechanic: { kind: "ice", accel: 3 },
    monsters: [
      ["han-hon", "Hàn hồn"],
      ["bang-thu", "Băng thú"],
      ["bang-ma", "Băng ma"],
      ["tuyet-hung", "Tuyết hùng", "tho"],
      ["han-bang-cu-nhan", "Hàn băng cự nhân"],
    ],
    elites: [
      ["tuyet-hung-vuong", "Tuyết Hùng Vương"],
      ["bang-phach-ma", "Băng Phách Ma Tướng"],
    ],
    eliteTraits: [["shield"], ["fast", "split"], ["shield"]],
    boss: ["bang-long", "Băng Long"],
  },
  {
    id: "co-chien-truong",
    name: "Cổ Chiến Trường",
    element: "kim",
    tier: 5,
    unlockRealm: realmLevelOf("hoa-than", 1),
    durationSec: 900,
    mechanicDesc: "Tàn binh hồi sinh một lần.",
    mechanic: { kind: "reviveOnce", chance: 0.35, hpFraction: 0.5, delay: 0 },
    monsters: [
      ["phi-dau-lau", "Phi đầu lâu"],
      ["thuc-thi-quy", "Thực thi quỷ", "tho"],
      ["tan-binh", "Tàn binh"],
      ["chien-hon", "Chiến hồn"],
      ["cuong-thi", "Cương thi", "tho"],
    ],
    elites: [
      ["thi-vuong", "Thiết Giáp Thi Vương"],
      ["bach-cot-tuong", "Bạch Cốt Tướng Quân"],
    ],
    eliteTraits: [["shield", "split"], ["fast"], ["split", "explode"]],
    boss: ["minh-tuong", "Minh Tướng"],
  },
  {
    id: "huyet-hai",
    name: "Huyết Hải",
    element: "thuy",
    tier: 6,
    unlockRealm: realmLevelOf("luyen-hu", 1),
    durationSec: 900,
    mechanicDesc: "Thủy triều thu hẹp bản đồ theo chu kỳ.",
    mechanic: { kind: "tide", maxRadius: 900, minRadius: 260, periodSec: 60, dps: 0.08 },
    monsters: [
      ["huyet-trung", "Huyết trùng", "moc"],
      ["huyet-dia", "Huyết đỉa"],
      ["huyet-quy", "Huyết quỷ", "hoa"],
      ["lot-da-quy", "Lột da quỷ"],
      ["huyet-ma", "Huyết ma"],
    ],
    elites: [
      ["huyet-dia-vuong", "Huyết Đỉa Vương"],
      ["huyet-ma-cong", "Huyết Ma Công Tước"],
    ],
    eliteTraits: [["split"], ["shield", "fast"], ["explode", "split"]],
    boss: ["huyet-hai-ma-vien", "Huyết Hải Ma Viên"],
  },
  {
    id: "loi-vuc",
    name: "Lôi Vực",
    element: "kim",
    tier: 8,
    unlockRealm: realmLevelOf("hop-the", 1),
    durationSec: 900,
    mechanicDesc: "Sét đánh ngẫu nhiên, trúng cả yêu thú.",
    mechanic: {
      kind: "lightning",
      everySec: 2.5,
      count: 3,
      radius: 40,
      delay: 1,
      damage: 0.15,
      monsterHpFraction: 0.5,
    },
    monsters: [
      ["loi-cau", "Lôi cầu"],
      ["dien-xa", "Điện xà", "moc"],
      ["loi-thu", "Lôi thú"],
      ["loi-ma", "Lôi ma", "thuy"],
      ["loi-nhan", "Lôi nhân"],
    ],
    elites: [
      ["loi-thu-vuong", "Tử Lôi Thú Vương"],
      ["kim-loi-nhan", "Kim Lôi Cự Nhân"],
    ],
    eliteTraits: [
      ["fast", "explode"],
      ["shield", "explode"],
      ["fast", "split"],
    ],
    boss: ["loi-long", "Lôi Long"],
  },
  {
    id: "hu-khong-loan-luu",
    name: "Hư Không Loạn Lưu",
    element: "tho",
    aspect: "am",
    tier: 10,
    unlockRealm: realmLevelOf("dai-thua", 1),
    durationSec: 900,
    mechanicDesc: "Khe không gian dịch chuyển người chơi.",
    mechanic: { kind: "rifts", count: 4, radius: 26, lifeSec: 10, jump: 220 },
    monsters: [
      ["hu-anh", "Hư ảnh"],
      ["khong-gian-xoay", "Không gian xoáy"],
      ["nhan-ma", "Nhãn ma", "hoa"],
      ["anh-ma", "Ảnh ma"],
      ["phe-hon", "Phệ hồn"],
    ],
    elites: [
      ["phe-hon-vuong", "Phệ Hồn Vương"],
      ["thien-nhan-ma", "Thiên Nhãn Ma"],
    ],
    eliteTraits: [
      ["shield", "split"],
      ["fast", "explode"],
      ["shield", "fast"],
    ],
    boss: ["u-minh-quy-hau", "U Minh Quỷ Hậu"],
  },
  {
    id: "thien-kiep-dai",
    name: "Thiên Kiếp Đài",
    element: "kim",
    aspect: "quang",
    tier: 14,
    unlockRealm: realmLevelOf("do-kiep", 1),
    durationSec: 1200,
    mechanicDesc: "Lôi kiếp giáng theo đợt, mạnh dần.",
    mechanic: {
      kind: "tribulation",
      everySec: 30,
      strikes: 5,
      gapSec: 0.6,
      radius: 56,
      delay: 1.1,
      damage: 0.12,
      growth: 0.05,
    },
    monsters: [
      ["nhat-ma", "Nhật ma", "hoa"],
      ["tinh-the-ve", "Tinh thể vệ", "thuy"],
      ["la-sat", "La sát", "moc"],
      ["thach-ve", "Thạch vệ", "tho"],
      ["loi-tuong", "Lôi tướng"],
    ],
    elites: [
      ["kim-giap-ve", "Kim Giáp Thiên Vệ"],
      ["la-sat-vuong", "La Sát Vương"],
    ],
    eliteTraits: [
      ["shield", "fast"],
      ["split", "explode"],
      ["shield", "explode"],
    ],
    boss: ["kim-long", "Kim Long"],
  },

  // Giới nhánh. Luôn để sau 9 giới chính: tháp tính trọng theo thứ tự giới chính.
  {
    id: "van-kiem-trung",
    name: "Vạn Kiếm Trủng",
    element: "kim",
    tier: 7,
    unlockRealm: realmLevelOf("luyen-hu", 5),
    durationSec: 900,
    branch: true,
    mechanicDesc: "Kiếm trận quét theo làn, chém cả yêu thú. Đứng vào khe giữa hai làn.",
    mechanic: {
      kind: "swordLanes",
      everySec: 8,
      lanes: 5,
      spacing: 110,
      width: 44,
      delay: 1.4,
      damage: 0.16,
      monsterHpFraction: 0.5,
    },
    monsters: [
      ["doan-kiem-linh", "Đoản kiếm linh"],
      ["phi-kiem-linh", "Phi kiếm linh"],
      ["phu-linh", "Phủ linh"],
      ["kiem-no", "Kiếm nô", "hoa"],
      ["thiet-khoi", "Thiết khôi"],
    ],
    elites: [
      ["kiem-thi", "Huyết Kiếm Thi"],
      ["cu-thiet-khoi", "Cự Thiết Khôi Lỗi"],
    ],
    eliteTraits: [["fast"], ["shield", "split"], ["fast", "explode"]],
    boss: ["thiet-long", "Vạn Kiếm Thiết Long"],
  },
  {
    id: "cuu-u-minh-phu",
    name: "Cửu U Minh Phủ",
    element: "thuy",
    aspect: "am",
    tier: 9,
    unlockRealm: realmLevelOf("hop-the", 5),
    durationSec: 900,
    branch: true,
    mechanicDesc: "Trụ chiêu hồn làm yêu thú nhanh hơn. Đứng cạnh trụ để phá: nổ vào bầy, hồi máu.",
    mechanic: {
      kind: "soulPillar",
      everySec: 25,
      distance: 230,
      radius: 60,
      breakSec: 3,
      speedMult: 1.2,
      blastRadius: 260,
      monsterHpFraction: 0.6,
      healFraction: 0.1,
    },
    monsters: [
      ["du-hon", "Du hồn"],
      ["quy-dau", "Quỷ đầu"],
      ["nga-quy", "Ngạ quỷ", "moc"],
      ["cau-hon-su", "Câu hồn sứ"],
      ["thi-khoi", "Thi khôi", "tho"],
    ],
    elites: [
      ["minh-phu-phan-quan", "Minh Phủ Phán Quan"],
      ["quy-vuong", "Hoàng Tuyền Quỷ Vương"],
    ],
    eliteTraits: [
      ["fast", "split"],
      ["shield", "explode"],
      ["fast", "shield"],
    ],
    boss: ["cot-long", "Cửu U Cốt Long"],
  },
  {
    id: "thai-hu-me-lam",
    name: "Thái Hư Mê Lâm",
    element: "moc",
    tier: 12,
    unlockRealm: realmLevelOf("dai-thua", 5),
    durationSec: 900,
    branch: true,
    mechanicDesc: "Sương mù che tầm nhìn. Chạm linh đăng để soi sáng và làm choáng yêu thú gần đó.",
    mechanic: {
      kind: "fog",
      sight: 125,
      litSight: 300,
      litSec: 9,
      lamps: 3,
      lampRadius: 26,
      lampLifeSec: 25,
      stunRadius: 170,
      stunSec: 2,
    },
    monsters: [
      ["vu-nga", "Vụ nga"],
      ["khieu-chu", "Khiêu chu"],
      ["kinh-cuc-yeu", "Kinh cức yêu"],
      ["thu-nu", "Thụ nữ"],
      ["moc-khoi", "Mộc khôi", "tho"],
    ],
    elites: [
      ["vu-chu-vuong", "Mê Vụ Chu Vương"],
      ["thu-yeu-co", "Vạn Niên Thụ Yêu"],
    ],
    eliteTraits: [
      ["fast", "split"],
      ["shield", "explode"],
      ["fast", "explode"],
    ],
    boss: ["vu-giao", "Mê Vụ Yêu Giao"],
  },
  {
    id: "phan-thien-co-tran",
    name: "Phần Thiên Cổ Trận",
    element: "hoa",
    tier: 13,
    unlockRealm: realmLevelOf("dai-thua", 7),
    durationSec: 900,
    branch: true,
    mechanicDesc: "Đại trận thiêu trời theo chu kỳ. Chạy vào trận nhãn trước khi lửa giáng.",
    mechanic: {
      kind: "shelter",
      everySec: 28,
      warnSec: 5,
      distance: 200,
      radius: 64,
      damage: 0.4,
      monsterHpFraction: 0.6,
    },
    monsters: [
      ["hoa-chau", "Hỏa châu"],
      ["hoa-toan", "Hỏa toàn"],
      ["dung-nham-quy", "Dung nham quỷ", "tho"],
      ["viem-ma", "Viêm ma"],
      ["hoa-cu-nhan", "Hỏa cự nhân"],
    ],
    elites: [
      ["xich-luyen-ma", "Xích Luyện Ma Tôn"],
      ["hoa-xa-su", "Hỏa Xà Trận Sư"],
    ],
    eliteTraits: [
      ["fast", "explode"],
      ["shield", "split"],
      ["shield", "explode"],
    ],
    boss: ["phuong-hoang", "Phần Thiên Phượng Hoàng"],
  },
  {
    id: "thai-co-sa-mac",
    name: "Thái Cổ Sa Mạc",
    element: "tho",
    tier: 16,
    unlockRealm: realmLevelOf("do-kiep", 4),
    durationSec: 1200,
    branch: true,
    mechanicDesc: "Hố lưu sa làm chậm mọi thứ. Dụ yêu thú vào hố, đừng để mình lún lâu.",
    mechanic: {
      kind: "quicksand",
      count: 5,
      radius: 80,
      lifeSec: 16,
      playerSpeed: 0.6,
      monsterSpeed: 0.35,
      graceSec: 2,
      dps: 0.05,
    },
    monsters: [
      ["giap-trung", "Giáp trùng"],
      ["sa-tich", "Sa tích"],
      ["kim-hat", "Kim hạt", "kim"],
      ["khuyen-ve", "Khuyển thủ vệ", "hoa"],
      ["thach-dung", "Thạch dũng"],
    ],
    elites: [
      ["thien-hat-vuong", "Thiên Hạt Vương"],
      ["co-mo-tuong", "Cổ Mộ Tướng Quân"],
    ],
    eliteTraits: [
      ["fast", "split"],
      ["shield", "explode"],
      ["fast", "shield"],
    ],
    boss: ["nhan-su", "Nhân Diện Sư Vương"],
  },
  {
    id: "hon-don-hai",
    name: "Hỗn Độn Hải",
    element: "thuy",
    aspect: "hon-don",
    tier: 18,
    unlockRealm: realmLevelOf("do-kiep", 7),
    durationSec: 1200,
    branch: true,
    mechanicDesc: "Hố đen hút cả người lẫn yêu thú. Dụ bầy vào lõi để nghiền nát.",
    mechanic: {
      kind: "blackHole",
      everySec: 22,
      lifeSec: 9,
      distance: 190,
      radius: 240,
      core: 34,
      pull: 75,
      monsterPull: 150,
      dps: 0.15,
      monsterDps: 1.5,
    },
    monsters: [
      ["tinh-nhuc", "Tinh nhục"],
      ["ta-tinh", "Tà tinh", "hoa"],
      ["hon-don-giai", "Hỗn độn giải"],
      ["vo-hinh-ma", "Vô hình ma", "moc"],
      ["bach-nhan", "Bách nhãn", "tho"],
    ],
    elites: [
      ["gioi-phoc-gia", "Giới Phọc Giả"],
      ["hon-don-su", "Hỗn Độn Chức Sư"],
    ],
    eliteTraits: [
      ["shield", "fast"],
      ["split", "explode"],
      ["fast", "explode"],
    ],
    boss: ["hon-don-ma-than", "Hỗn Độn Ma Thần"],
  },
  {
    id: "thien-quang-dien",
    name: "Thiên Quang Thánh Điện",
    element: "hoa",
    aspect: "quang",
    tier: 11,
    unlockRealm: realmLevelOf("dai-thua", 3),
    durationSec: 900,
    branch: true,
    mechanicDesc:
      "Trụ quang mọc lên, ba tia sáng quay quanh. Chạy theo chiều quay, dụ yêu thú vào tia.",
    mechanic: {
      kind: "sunWheel",
      everySec: 24,
      warnSec: 2,
      lifeSec: 9,
      distance: 140,
      arms: 3,
      reach: 420,
      width: 26,
      spin: 0.32,
      damage: 0.16,
      monsterDps: 1.5,
    },
    monsters: [
      ["quang-tinh", "Quang tinh"],
      ["quang-luan", "Quang luân"],
      ["thanh-ve", "Thánh vệ"],
      ["su-thuu", "Sư thứu", "tho"],
      ["song-dien-dong", "Song diện thiên đồng"],
    ],
    elites: [
      ["kim-duc-tuong", "Kim Dực Thiên Tướng"],
      ["than-nguu", "Thánh Quang Thần Ngưu"],
    ],
    eliteTraits: [
      ["fast", "shield"],
      ["split", "explode"],
      ["fast", "explode"],
    ],
    boss: ["luc-duc-quang-ton", "Lục Dực Quang Tôn"],
  },
  {
    id: "thien-co-thanh",
    name: "Thiên Cơ Khôi Thành",
    element: "kim",
    tier: 15,
    unlockRealm: realmLevelOf("do-kiep", 3),
    durationSec: 1200,
    branch: true,
    mechanicDesc:
      "Bánh răng khổng lồ lăn theo đường đã vạch, nghiền cả yêu thú. Đứng ngoài vệt đỏ.",
    mechanic: {
      kind: "gears",
      everySec: 11,
      count: 4,
      radius: 36,
      length: 1000,
      speed: 260,
      delay: 1.5,
      damage: 0.18,
      monsterDps: 3,
    },
    monsters: [
      ["phi-nhan", "Phi nhận"],
      ["co-quan-mau", "Cơ quan mâu"],
      ["thiet-ve", "Thiết vệ"],
      ["co-quan-khoi", "Cơ quan khôi", "thuy"],
      ["tu-thiet-khoi", "Tú thiết khôi", "tho"],
    ],
    elites: [
      ["thien-co-thong-linh", "Thiên Cơ Thống Lĩnh"],
      ["huyen-thiet-cu-than", "Huyền Thiết Cự Thần"],
    ],
    eliteTraits: [
      ["fast", "explode"],
      ["shield", "split"],
      ["shield", "fast"],
    ],
    boss: ["ngan-long", "Bách Luyện Ngân Long"],
  },
  {
    id: "quy-khu-tham-uyen",
    name: "Quy Khư Thâm Uyên",
    element: "thuy",
    tier: 17,
    unlockRealm: realmLevelOf("do-kiep", 6),
    durationSec: 1200,
    branch: true,
    mechanicDesc:
      "Dưới biển sâu hơi thở cạn dần. Chạm bọt khí để thở và làm choáng yêu thú gần đó.",
    mechanic: {
      kind: "breath",
      maxSec: 24,
      bubbles: 3,
      bubbleRadius: 26,
      bubbleLifeSec: 18,
      refillSec: 14,
      dps: 0.06,
      stunRadius: 130,
      stunSec: 1,
    },
    monsters: [
      ["hai-mau", "Hải mẫu"],
      ["xich-lan-ngu", "Xích lân ngư", "hoa"],
      ["giao-nhan", "Giao nhân"],
      ["hung-sa", "Hung sa"],
      ["huyen-quy", "Huyền quy", "tho"],
    ],
    elites: [
      ["giao-nu-vuong", "Giao Nhân Nữ Vương"],
      ["loi-man-vuong", "Thâm Uyên Man Vương"],
    ],
    eliteTraits: [
      ["fast", "split"],
      ["shield", "explode"],
      ["fast", "shield"],
    ],
    boss: ["quy-khu-hai-ma", "Quy Khư Hải Ma"],
  },
  {
    id: "kien-moc-than-khu",
    name: "Kiến Mộc Thần Khư",
    element: "moc",
    tier: 19,
    unlockRealm: realmLevelOf("do-kiep", 8),
    durationSec: 1200,
    branch: true,
    mechanicDesc:
      "Bốn mùa luân phiên: Xuân hồi máu, Hạ tăng sát thương, Thu nhiều linh khí, Đông làm chậm. Yêu thú cũng chịu theo mùa.",
    mechanic: {
      kind: "seasons",
      seasonSec: 20,
      playerHeal: 0.01,
      monsterHeal: 0.02,
      might: 1.3,
      hurt: 1.2,
      xpMult: 1.5,
      playerSpeed: 0.88,
      monsterSpeed: 0.65,
    },
    monsters: [
      ["ngoc-diep", "Ngọc điệp"],
      ["linh-phong", "Linh phong"],
      ["moc-dong", "Mộc đồng"],
      ["diep-tinh", "Diệp tinh"],
      ["thanh-ngoc-tuong", "Thanh ngọc tượng", "tho"],
    ],
    elites: [
      ["phong-hau", "Kim Phong Nữ Vương"],
      ["van-diep-su", "Vạn Diệp Thần Sư"],
    ],
    eliteTraits: [
      ["fast", "split"],
      ["shield", "explode"],
      ["fast", "shield"],
    ],
    boss: ["cau-mang", "Câu Mang Yêu Thần"],
  },
  {
    id: "con-luan-thien-mon",
    name: "Côn Luân Thiên Môn",
    element: "tho",
    tier: 20,
    unlockRealm: realmLevelOf("do-kiep", 9),
    durationSec: 1200,
    branch: true,
    mechanicDesc:
      "Ba cổng trời mở ra, bước vào một cổng: Sinh hồi máu, Thương tăng sát thương, Tử quét sạch yêu thú gần. Bỏ cả ba thì đá trời giáng.",
    mechanic: {
      kind: "gates",
      everySec: 32,
      staySec: 12,
      distance: 170,
      radius: 26,
      heal: 0.4,
      haste: 1.25,
      hasteSec: 12,
      might: 1.5,
      hurt: 1.25,
      mightSec: 15,
      sweepRadius: 260,
      sweepHpFraction: 1,
      hpCost: 0.3,
      rocks: 4,
      rockGapSec: 0.6,
      rockRadius: 64,
      rockDelay: 1.1,
      rockDamage: 0.18,
    },
    monsters: [
      ["thach-thu", "Thạch thử"],
      ["van-duong", "Vân dương"],
      ["vu-nhan", "Vũ nhân", "kim"],
      ["duc-su", "Dực sư"],
      ["doc-nhan-luc-si", "Độc nhãn lực sĩ"],
    ],
    elites: [
      ["thien-mon-ve", "Thiên Môn Vệ Tướng"],
      ["cu-linh-than", "Cự Linh Thần"],
    ],
    eliteDamage: 0.8,
    eliteTraits: [
      ["fast", "explode"],
      ["shield", "split"],
      ["shield", "fast"],
    ],
    boss: ["khai-minh-thu", "Cửu Đầu Khai Minh Thú"],
  },
];

/** Thủ của yêu thú tăng 8% cộng dồn mỗi chặng cảnh giới, tách khỏi chỉ số gốc của tu sĩ. */
const DEF_BY_TIER = [
  1, 1.999, 2.72, 3.7, 5.034, 6.848, 7.988, 9.317, 10.868, 12.676, 13.69, 14.785, 15.968, 17.246,
  18.154, 18.625, 19.606, 20.115, 20.638, 21.174,
] as const;
/** Đồ cho tới 40% tốc độ chạy, nên yêu thú giới sau cũng nhanh hơn 2% mỗi cấp giới. */
export const SPEED_PER_TIER = 0.02;
const hpScale = (s: Spec) => zoneHpScale(s.tier);
const dmgScale = (s: Spec) => zoneDamageScale(s.tier);
const defScale = (s: Spec) => DEF_BY_TIER[s.tier - 1] ?? 1;
const aspectOf = (s: Spec) => (s.aspect ? { aspect: s.aspect } : {});
const r1 = (v: number) => Math.round(v);

function scaled(
  s: Spec,
  base: Omit<Monster, "id" | "name" | "tier" | "element">,
): Omit<Monster, "id" | "name" | "tier" | "element"> {
  return {
    ...base,
    hp: r1(base.hp * hpScale(s)),
    damage: r1(base.damage * dmgScale(s)),
    def: r1(base.def * defScale(s)),
    speed: r1(base.speed * (1 + SPEED_PER_TIER * (s.tier - 1))),
  };
}

export const ZONE_PACK_MONSTERS: readonly Monster[] = SPECS.flatMap((s) => [
  ...s.monsters.map(([id, name, el], i) => ({
    id,
    name,
    tier: "normal" as const,
    element: el ?? s.element,
    ...(el ? {} : aspectOf(s)),
    ...scaled(s, ROLE[ROLES[i] ?? "basic"]),
  })),
  ...s.elites.map(([id, name], i) => ({
    id,
    name,
    tier: "elite" as const,
    element: s.element,
    ...aspectOf(s),
    ...scaled(s, i === 0 ? ELITE_A : ELITE_B),
  })),
  {
    id: s.boss[0],
    name: s.boss[1],
    tier: "boss" as const,
    element: s.element,
    ...aspectOf(s),
    ...scaled(s, BOSS),
  },
]);

/** Đợt sinh theo khuôn Thanh Vân Sơn, kéo giãn theo thời lượng giới. */
function waves(s: Spec): Zone["waves"] {
  const [a, b, c, d, e] = s.monsters.map(([id]) => id) as [string, string, string, string, string];
  const k = s.durationSec / 900;
  const t = (x: number) => Math.round(x * k);
  const monsters: [string, number][][] = [
    [
      [a, 2],
      [b, 1],
    ],
    [
      [a, 3],
      [b, 2],
      [c, 1],
    ],
    [
      [b, 2],
      [c, 2],
      [d, 1],
    ],
    [
      [c, 2],
      [d, 3],
      [a, 2],
    ],
    [
      [c, 2],
      [d, 3],
      [e, 1],
    ],
    [
      [d, 3],
      [e, 2],
      [b, 2],
    ],
    [
      [d, 2],
      [e, 2],
    ],
  ];
  return WAVE_CURVE.map((w, i) => ({
    fromSec: t(w.from),
    toSec: t(w.to),
    perSec: w.perSec,
    hpScale: w.hp,
    dmgScale: w.dmg,
    monsters: (monsters[i] ?? []).map(([id, weight]) => ({ id, weight })),
  }));
}

export const ZONE_PACK: readonly Zone[] = SPECS.map((s) => {
  const k = s.durationSec / 900;
  const [ea, eb] = s.elites.map(([id]) => id) as [string, string];
  return {
    id: s.id,
    name: s.name,
    element: s.element,
    ...aspectOf(s),
    tier: s.tier,
    unlockRealm: s.unlockRealm,
    durationSec: s.durationSec,
    waves: waves(s),
    elites: [
      { atSec: Math.round(300 * k), id: ea, count: 1, traits: s.eliteTraits[0] },
      { atSec: Math.round(450 * k), id: ea, count: 1, traits: s.eliteTraits[2] },
      { atSec: Math.round(600 * k), id: eb, count: 1, traits: s.eliteTraits[1] },
      { atSec: Math.round(600 * k), id: ea, count: 2, traits: s.eliteTraits[2] },
      { atSec: Math.round(750 * k), id: eb, count: 1, traits: s.eliteTraits[1] },
    ].map((e) => ({ ...e, ...(s.eliteDamage ? { dmgScale: s.eliteDamage } : {}) })),
    boss: { atSec: s.durationSec, id: s.boss[0] },
    mechanicDesc: s.mechanicDesc,
    mechanic: s.mechanic,
    ...(s.branch ? { branch: true } : {}),
  };
});

/** Boss 3 pha cùng khuôn Thanh Vân Lão Thụ, sát thương nhân theo giới, gọi yêu thú của giới. */
export const BOSS_PACK: readonly Boss[] = SPECS.map((s) => {
  const m = dmgScale(s);
  const d = (x: number) => r1(x * m);
  const [a, , c, d4, e] = s.monsters.map(([id]) => id) as [string, string, string, string, string];
  const special = BOSS_SPECIALS[s.boss[0]];
  if (!special) throw new RangeError(`boss ${s.boss[0]} chưa có đòn riêng`);
  return {
    id: s.boss[0],
    special: { move: special[0], ultimate: special[1], damage: d(28) },
    phases: [
      {
        hpBelow: 1,
        cooldown: 3.4,
        speedScale: 1,
        attacks: [
          { kind: "slam", radius: 64, delay: 1.2, damage: d(28), count: 1, spread: 0 },
          { kind: "summon", monster: a, count: 8 },
        ],
      },
      {
        hpBelow: 0.66,
        cooldown: 2.9,
        speedScale: 1.15,
        attacks: [
          { kind: "slam", radius: 64, delay: 1.1, damage: d(30), count: 2, spread: 80 },
          { kind: "nova", radius: 150, delay: 1.5, damage: d(26) },
          { kind: "summon", monster: c, count: 6 },
        ],
      },
      {
        hpBelow: 0.33,
        cooldown: 2.3,
        speedScale: 1.3,
        attacks: [
          { kind: "slam", radius: 56, delay: 1, damage: d(32), count: 4, spread: 96 },
          { kind: "nova", radius: 170, delay: 1.3, damage: d(30) },
          { kind: "summon", monster: s.tier >= 6 ? e : d4, count: 6 },
        ],
      },
    ],
  };
});
