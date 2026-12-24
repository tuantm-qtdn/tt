import type {
  ElementId,
  ProcAct,
  ProcWhen,
  Technique,
  TechniqueGrade,
  TechniqueKind,
} from "./schema.ts";

/**
 * Tâm pháp, Thân pháp, Hộ thể và Bí thuật tự kích hoạt trong trận (sim/procs.ts). Số liệu là mức
 * tầng 1, Phàm phẩm. Chỉ số cộng sẵn của các quyển này thấp hơn quyển thuần chỉ số cùng loại.
 */
type Row = [
  id: string,
  grade: TechniqueGrade,
  name: string,
  desc: string,
  stats: Technique["stats"],
  when: ProcWhen,
  acts: ProcAct[],
  fx: string,
  fxEnd?: string,
];

const every = (sec: number): ProcWhen => ({ on: "every", sec });
const hurt = (sec: number): ProcWhen => ({ on: "hurt", sec });
const low = (below: number, sec: number): ProcWhen => ({ on: "low", below, sec });
const move = (sec: number): ProcWhen => ({ on: "move", sec });
const kills = (count: number): ProcWhen => ({ on: "kills", count });
const levelUp: ProcWhen = { on: "levelUp" };

const blast = (
  radius: number,
  damage: number,
  { slowPct = 0, stunSec = 0 }: { slowPct?: number; stunSec?: number } = {},
): ProcAct => ({ do: "blast", radius, damage, slowPct, stunSec });
const strike = (count: number, radius: number, damage: number, slowPct = 0): ProcAct => ({
  do: "strike",
  count,
  radius,
  damage,
  slowPct,
});
const heal = (pct: number): ProcAct => ({ do: "heal", pct });
const shield = (pct: number, sec: number): ProcAct => ({ do: "shield", pct, sec });
const haste = (pct: number, sec: number): ProcAct => ({ do: "haste", pct, sec });
const might = (pct: number, sec: number): ProcAct => ({ do: "might", pct, sec });
const dash = (distance: number): ProcAct => ({ do: "dash", distance });
const magnet: ProcAct = { do: "magnet" };

type Shelf = Partial<Record<TechniqueKind, readonly Row[]>>;

const BOOKS: Readonly<Record<ElementId, Shelf>> = {
  kim: {
    "tam-phap": [
      [
        "thai-bach-tinh-kinh",
        "manh",
        "Thái Bạch Tinh Kinh",
        "Dẫn tinh quang Thái Bạch; mỗi lần lên cấp có sao rơi hộ đạo.",
        { crit: 1 },
        levelUp,
        [strike(5, 50, 2.5)],
        "star-fall",
      ],
      [
        "kim-dan-duong-khi",
        "yeu",
        "Kim Đan Dưỡng Khí",
        "Nuôi khí trong kim đan, lên cấp thì hồi lại chút sinh lực.",
        { atk: 1 },
        levelUp,
        [heal(6)],
        "halo",
      ],
    ],
    "than-phap": [
      [
        "thuan-quang-thiem",
        "manh",
        "Thuấn Quang Thiểm",
        "Trúng đòn thì hóa quang lướt khỏi vòng vây.",
        { spd: 2 },
        hurt(12),
        [dash(130)],
        "blink-out",
        "blink-in",
      ],
      [
        "loi-anh-bo",
        "thuong",
        "Lôi Ảnh Bộ",
        "Chạy đủ đà thì mỗi bước chân nổ một tiếng sấm.",
        { spd: 2 },
        move(3),
        [blast(80, 1.6)],
        "thunderclap",
      ],
    ],
    "ho-the": [
      [
        "kim-chung-trao",
        "thuong",
        "Kim Chung Tráo",
        "Chuông vàng úp quanh thân, vỡ rồi lại tụ.",
        { def: 2 },
        every(15),
        [shield(10, 6)],
        "force-field",
      ],
      [
        "thien-loi-ho-giap",
        "manh",
        "Thiên Lôi Hộ Giáp",
        "Ai chạm vào giáp đều bị lôi quang đánh bật.",
        { def: 2 },
        hurt(4),
        [blast(90, 3, { stunSec: 0.6 })],
        "plasma-explosion",
      ],
    ],
    "bi-thuat": [
      [
        "thien-phat-chu",
        "cuc",
        "Thiên Phạt Chú",
        "Đủ số yêu thú bị diệt thì trời giáng thánh quang.",
        {},
        kills(60),
        [strike(8, 75, 5)],
        "holy-smite",
      ],
      [
        "ngung-thoi-quyet",
        "manh",
        "Ngưng Thời Quyết",
        "Cứ một lúc, thời gian quanh người đứng lại.",
        {},
        every(25),
        [blast(170, 0, { stunSec: 2 })],
        "time-stop",
      ],
    ],
  },
  moc: {
    "tam-phap": [
      [
        "van-vat-hoi-sinh",
        "manh",
        "Vạn Vật Hồi Sinh Kinh",
        "Mỗi lần lên cấp, hoa nở dưới chân, sinh cơ tràn về.",
        { hp: 10 },
        levelUp,
        [heal(15)],
        "healing-bloom",
      ],
      [
        "thanh-de-truong-sinh",
        "cuc",
        "Thanh Đế Trường Sinh Quyết",
        "Cứ một lúc, linh khí cỏ cây tự chữa lành thân thể.",
        { hp: 15 },
        every(15),
        [heal(9)],
        "heal-aoe",
      ],
    ],
    "than-phap": [
      [
        "phi-vu-bo",
        "yeu",
        "Phi Vũ Bộ",
        "Đi đủ đà thì thân nhẹ như lông chim.",
        { dodge: 0.5 },
        move(5),
        [haste(15, 2)],
        "feather-burst",
      ],
      [
        "du-long-than-phap",
        "thuong",
        "Du Long Thân Pháp",
        "Trúng đòn thì thân hình như rồng lượn, vọt đi thật nhanh.",
        { dodge: 1 },
        hurt(8),
        [haste(35, 2.5)],
        "haste",
      ],
    ],
    "ho-the": [
      [
        "bach-thao-hoi-xuan",
        "thuong",
        "Bách Thảo Hồi Xuân Giáp",
        "Lúc nguy cấp, trăm loại cỏ cùng nhả sinh khí.",
        { hp: 8 },
        low(0.35, 45),
        [heal(20)],
        "heal",
      ],
      [
        "trien-dang-giap",
        "yeu",
        "Triền Đằng Giáp",
        "Bị đánh thì rễ cây trồi lên giữ chân yêu thú.",
        { hp: 8 },
        hurt(10),
        [blast(75, 0, { stunSec: 0.7 })],
        "root-snare",
      ],
    ],
    "bi-thuat": [
      [
        "nhiep-hon-dai-phap",
        "thuong",
        "Nhiếp Hồn Đại Pháp",
        "Thu hồn yêu thú vừa ngã xuống để nuôi thân.",
        {},
        kills(50),
        [heal(4)],
        "soul-drain",
      ],
      [
        "thanh-phong-chu",
        "yeu",
        "Thanh Phong Chú",
        "Gió xanh cuốn hết linh khí trên đất về tay.",
        {},
        every(35),
        [magnet],
        "collect-burst",
      ],
    ],
  },
  thuy: {
    "tam-phap": [
      [
        "huyen-bang-tam-kinh",
        "thuong",
        "Huyền Băng Tâm Kinh",
        "Tâm lạnh như băng; lên cấp thì hàn khí tỏa ra làm chậm bầy yêu.",
        { hp: 5 },
        levelUp,
        [blast(150, 0.8, { slowPct: 50 })],
        "ice-crystal",
      ],
      [
        "thai-am-luyen-than",
        "manh",
        "Thái Âm Luyện Thần",
        "Trăng dẫn thủy triều; lên cấp thì hút hết linh khí trên đất.",
        { atk: 1 },
        levelUp,
        [magnet, heal(3)],
        "mana-burst",
      ],
    ],
    "than-phap": [
      [
        "dap-tuyet-vo-ngan",
        "thuong",
        "Đạp Tuyết Vô Ngân",
        "Bước chân để lại băng vỡ, yêu thú đuổi theo đều chậm lại.",
        { dodge: 1 },
        move(2.5),
        [blast(80, 0.4, { slowPct: 40 })],
        "ice-shatter",
      ],
      [
        "thuy-kinh-phan-than",
        "manh",
        "Thủy Kính Phân Thân",
        "Trúng đòn thì để lại bóng nước, chân thân đã ở nơi khác.",
        { dodge: 1 },
        hurt(14),
        [dash(110), haste(20, 2)],
        "warp-out",
        "warp-in",
      ],
    ],
    "ho-the": [
      [
        "huyen-bang-thuan",
        "manh",
        "Huyền Băng Thuẫn",
        "Kẻ nào đánh trúng thì cả bầy cùng đông cứng.",
        { hp: 5, def: 1 },
        hurt(7),
        [blast(100, 0.6, { stunSec: 1.2 })],
        "freeze",
      ],
      [
        "thien-thuy-bich",
        "yeu",
        "Thiên Thủy Bích",
        "Vách nước dựng lên rồi tan, đỡ được một lúc.",
        { def: 1 },
        every(18),
        [shield(7, 5)],
        "shield-block",
      ],
    ],
    "bi-thuat": [
      [
        "bao-tuyet-thien-lai",
        "manh",
        "Bão Tuyết Thiên Lai",
        "Gọi lốc tuyết xuống giữa bầy yêu, vừa đau vừa chậm.",
        {},
        every(10),
        [strike(4, 85, 2.4, 40)],
        "blizzard-vortex",
      ],
      [
        "van-vu-loi-chu",
        "thuong",
        "Vân Vũ Lôi Chú",
        "Mây dông tụ trên đầu yêu thú rồi giáng sét.",
        {},
        every(8),
        [strike(4, 60, 1.6)],
        "storm-cloud",
      ],
    ],
  },
  hoa: {
    "tam-phap": [
      [
        "tam-duong-chan-kinh",
        "thuong",
        "Tam Dương Chân Kinh",
        "Lên cấp thì chân hỏa bùng lên, đánh đau hơn một lúc.",
        { atk: 1 },
        levelUp,
        [might(25, 10)],
        "spirit-flame",
      ],
      [
        "phuong-hoang-niet-ban",
        "cuc",
        "Phượng Hoàng Niết Bàn Kinh",
        "Cận kề cái chết thì dục hỏa: hồi sinh lực và thiêu cả bầy.",
        { atk: 1, hp: 5 },
        low(0.3, 60),
        [heal(35), blast(170, 8)],
        "resurrection",
      ],
    ],
    "than-phap": [
      [
        "liet-hoa-phong-luan",
        "manh",
        "Liệt Hỏa Phong Luân",
        "Chân đạp phong hỏa luân, đi tới đâu nổ tới đó.",
        { spd: 2 },
        move(2),
        [blast(80, 1.8)],
        "barrel-explosion",
      ],
      [
        "dang-hoa-thuat",
        "yeu",
        "Đằng Hỏa Thuật",
        "Lửa phụt dưới chân, thỉnh thoảng vọt nhanh.",
        { spd: 1.5 },
        every(10),
        [haste(20, 2.5)],
        "jetpack",
      ],
    ],
    "ho-the": [
      [
        "bao-viem-giap",
        "thuong",
        "Bạo Viêm Giáp",
        "Giáp nổ ngược vào kẻ vừa ra đòn rồi tự liền lại.",
        { def: 1.5 },
        hurt(5),
        [blast(85, 2.5)],
        "grenade",
      ],
      [
        "nhat-thuc-ho-than",
        "cuc",
        "Nhật Thực Hộ Thân",
        "Lúc nguy cấp, nhật thực che thân: khiên dày và lửa đen thiêu quanh.",
        { def: 2, hp: 5 },
        low(0.4, 40),
        [shield(35, 7), blast(150, 5)],
        "eclipse",
      ],
    ],
    "bi-thuat": [
      [
        "cuong-huyet-thuat",
        "thuong",
        "Cuồng Huyết Thuật",
        "Càng diệt càng hăng, máu nóng làm đòn đánh nặng thêm.",
        {},
        kills(50),
        [might(30, 8)],
        "rage",
      ],
      [
        "diet-the-thien-hoa",
        "cuc",
        "Diệt Thế Thiên Hỏa",
        "Rất lâu mới gọi được một lần, một lần là sạch màn hình.",
        {},
        every(40),
        [blast(320, 14)],
        "nuke",
      ],
    ],
  },
  tho: {
    "tam-phap": [
      [
        "hoang-tuyen-quy-dien",
        "thuong",
        "Hoàng Tuyền Quỷ Điển",
        "Hồn yêu thú trôi về hoàng tuyền, để lại chút sinh khí.",
        { hp: 8 },
        kills(70),
        [heal(4)],
        "soul-rise",
      ],
      [
        "hon-nguyen-nhat-khi",
        "manh",
        "Hỗn Nguyên Nhất Khí",
        "Lên cấp thì một luồng hỗn nguyên khí bọc lấy thân.",
        { hp: 10 },
        levelUp,
        [shield(18, 10)],
        "magic-circle-cast",
      ],
    ],
    "than-phap": [
      [
        "suc-dia-thanh-thon",
        "cuc",
        "Súc Địa Thành Thốn",
        "Đi đủ đà thì bước một bước qua cả bầy yêu.",
        { spd: 2, dodge: 0.5 },
        move(4),
        [dash(90), blast(110, 5)],
        "portal",
        "teleporter-pad",
      ],
      [
        "thai-son-bo",
        "thuong",
        "Thái Sơn Bộ",
        "Bước chân nặng ngàn cân, giậm xuống là yêu thú choáng.",
        { hp: 5, spd: 1 },
        move(4),
        [blast(90, 0.7, { stunSec: 0.8 })],
        "heavy-landing",
      ],
    ],
    "ho-the": [
      [
        "bat-dong-nhu-son",
        "manh",
        "Bất Động Như Sơn",
        "Chịu một đòn, trả lại một trận động đất.",
        { hp: 10, def: 1 },
        hurt(8),
        [blast(120, 3.5, { stunSec: 1 })],
        "ground-slam",
      ],
      [
        "kim-dau-ho-the",
        "thuong",
        "Kim Đẩu Hộ Thể",
        "Lúc nguy cấp, linh hạch trong người bung thành khiên.",
        { hp: 10 },
        low(0.35, 40),
        [shield(22, 6)],
        "energy-core",
      ],
    ],
    "bi-thuat": [
      [
        "van-linh-te",
        "manh",
        "Vạn Linh Tế",
        "Tế hồn yêu thú đã diệt, gọi quỷ đầu bay ra cắn xé.",
        {},
        kills(45),
        [strike(5, 70, 3.2)],
        "necro-skulls",
      ],
      [
        "tu-linh-phap-tran",
        "yeu",
        "Tụ Linh Pháp Trận",
        "Trận pháp gom linh khí, kèm chút hồi phục.",
        {},
        every(40),
        [magnet, heal(3)],
        "spell-charge",
      ],
    ],
  },
};

const EXP: Record<TechniqueGrade, number> = { yeu: 4, thuong: 5, manh: 5, cuc: 6 };

export const PROC_ART_TECHNIQUES: readonly Technique[] = (
  Object.entries(BOOKS) as [ElementId, Shelf][]
).flatMap(([element, shelf]) =>
  (Object.entries(shelf) as [TechniqueKind, readonly Row[]][]).flatMap(([kind, rows]) =>
    rows.map(([id, grade, name, desc, stats, when, acts, fx, fxEnd]) => ({
      id,
      kind,
      element,
      grade,
      name,
      desc,
      stats,
      ...(kind === "tam-phap" ? { expPct: EXP[grade] } : {}),
      proc: { when, acts, fx, ...(fxEnd ? { fxEnd } : {}) },
    })),
  ),
);
