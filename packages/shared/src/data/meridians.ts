import { CHARACTERS } from "./characters.ts";
import type { GearStat, MasteryRules, MeridianNode, MeridianTree } from "./schema.ts";

export const MASTERY_RULES: MasteryRules = { base: 300, exponent: 1.5, maxLevel: 100 };

type S = { stat: GearStat; value: number };
const COSTS = [1, 1, 2, 2, 3, 4];

/** Bốn đường kinh, mỗi đường 6 huyệt đi ra từ Đan Điền. */
const BRANCHES: { name: string; names: string[]; stats: S[][] }[] = [
  {
    // Thủ Thái Âm: sinh lực
    name: "Thủ Thái Âm",
    names: ["Trung Phủ", "Vân Môn", "Thiên Phủ", "Hiệp Bạch", "Xích Trạch", "Thái Uyên"],
    stats: [
      [{ stat: "hp", value: 10 }],
      [{ stat: "hp", value: 15 }],
      [{ stat: "hpPct", value: 3 }],
      [{ stat: "def", value: 2 }],
      [{ stat: "hpPct", value: 5 }],
      [
        { stat: "regen", value: 0.5 },
        { stat: "hpPct", value: 5 },
      ],
    ],
  },
  {
    // Túc Dương Minh: công
    name: "Túc Dương Minh",
    names: ["Thừa Khấp", "Địa Thương", "Giáp Xa", "Hạ Quan", "Đầu Duy", "Túc Tam Lý"],
    stats: [
      [{ stat: "atk", value: 1 }],
      [{ stat: "atk", value: 2 }],
      [{ stat: "might", value: 3 }],
      [{ stat: "atk", value: 3 }],
      [{ stat: "might", value: 5 }],
      [
        { stat: "might", value: 6 },
        { stat: "amount", value: 1 },
      ],
    ],
  },
  {
    // Đốc mạch: bạo kích
    name: "Đốc mạch",
    names: ["Trường Cường", "Yêu Du", "Mệnh Môn", "Chí Dương", "Đại Chùy", "Bách Hội"],
    stats: [
      [{ stat: "crit", value: 1 }],
      [{ stat: "critDmg", value: 5 }],
      [{ stat: "crit", value: 2 }],
      [{ stat: "critDmg", value: 8 }],
      [{ stat: "crit", value: 3 }],
      [
        { stat: "critDmg", value: 15 },
        { stat: "cooldown", value: 3 },
      ],
    ],
  },
  {
    // Nhâm mạch: cơ duyên
    name: "Nhâm mạch",
    names: ["Hội Âm", "Khúc Cốt", "Quan Nguyên", "Khí Hải", "Thần Khuyết", "Đản Trung"],
    stats: [
      [{ stat: "magnet", value: 5 }],
      [{ stat: "spd", value: 2 }],
      [{ stat: "growth", value: 3 }],
      [{ stat: "luck", value: 5 }],
      [{ stat: "spd", value: 3 }],
      [
        { stat: "growth", value: 6 },
        { stat: "dodge", value: 2 },
      ],
    ],
  },
];

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/\s+/g, "-");

/** Hai huyệt riêng của từng tu sĩ (nối hai đầu kinh). Tu sĩ chưa có dòng ở đây dùng mặc định. */
const SIGNATURE: Record<string, [S[], S[]]> = {
  "kiem-tu": [
    [{ stat: "amount", value: 1 }],
    [
      { stat: "crit", value: 4 },
      { stat: "spd", value: 3 },
    ],
  ],
  "hoa-phap-tu": [
    [{ stat: "area", value: 12 }],
    [
      { stat: "might", value: 8 },
      { stat: "duration", value: 10 },
    ],
  ],
  "the-tu": [
    [{ stat: "def", value: 6 }],
    [
      { stat: "hpPct", value: 10 },
      { stat: "regen", value: 0.5 },
    ],
  ],
  "loi-tu": [
    [{ stat: "crit", value: 4 }],
    [
      { stat: "cooldown", value: 4 },
      { stat: "might", value: 5 },
    ],
  ],
  "phu-tu": [
    [{ stat: "area", value: 10 }],
    [
      { stat: "might", value: 8 },
      { stat: "luck", value: 5 },
    ],
  ],
  "tran-tu": [
    [{ stat: "duration", value: 12 }],
    [
      { stat: "area", value: 8 },
      { stat: "def", value: 3 },
    ],
  ],
  "dan-tu": [
    [{ stat: "regen", value: 1 }],
    [
      { stat: "duration", value: 10 },
      { stat: "growth", value: 5 },
    ],
  ],
  "ngu-thu-su": [
    [{ stat: "might", value: 8 }],
    [
      { stat: "spd", value: 4 },
      { stat: "hpPct", value: 6 },
    ],
  ],
  "phat-tu": [
    [{ stat: "hpPct", value: 10 }],
    [
      { stat: "def", value: 4 },
      { stat: "area", value: 8 },
    ],
  ],
  "ma-tu": [
    [{ stat: "lifesteal", value: 1.5 }],
    [
      { stat: "might", value: 8 },
      { stat: "critDmg", value: 15 },
    ],
  ],
  "thuy-tu": [
    [{ stat: "spd", value: 5 }],
    [
      { stat: "might", value: 7 },
      { stat: "cooldown", value: 3 },
    ],
  ],
  "bang-tu": [
    [{ stat: "area", value: 11 }],
    [
      { stat: "critDmg", value: 14 },
      { stat: "def", value: 3 },
    ],
  ],
  "hon-don-tu": [
    [{ stat: "duration", value: 12 }],
    [
      { stat: "might", value: 8 },
      { stat: "area", value: 5 },
    ],
  ],
};
const DEFAULT_SIGNATURE: [S[], S[]] = [
  [{ stat: "might", value: 8 }],
  [
    { stat: "hpPct", value: 8 },
    { stat: "luck", value: 5 },
  ],
];

/** Sáu kỳ kinh, mỗi đường 4 huyệt. Mỗi tu sĩ luyện hai đường hợp với lối đánh của mình. */
const EXTRA_VESSELS = {
  xung: { name: "Xung mạch", points: ["Khí Xung", "Hoành Cốt", "Đại Hách", "U Môn"] },
  doi: { name: "Đới mạch", points: ["Đới Mạch", "Ngũ Xu", "Duy Đạo", "Chương Môn"] },
  "am-duy": { name: "Âm Duy mạch", points: ["Trúc Tân", "Phủ Xá", "Đại Hoành", "Kỳ Môn"] },
  "duong-duy": {
    name: "Dương Duy mạch",
    points: ["Kim Môn", "Dương Giao", "Kiên Tỉnh", "Phong Trì"],
  },
  "am-kieu": { name: "Âm Kiều mạch", points: ["Nhiên Cốc", "Chiếu Hải", "Giao Tín", "Tình Minh"] },
  "duong-kieu": { name: "Dương Kiều mạch", points: ["Thân Mạch", "Bộc Tham", "Cư Liêu", "Nhu Du"] },
} as const;
const EXTRA_COSTS = [2, 3, 3, 4];

/** Chỉ số của 4 huyệt trên một kỳ kinh. */
const EXTRA_STEPS = {
  might: [2, 2, 3, 4],
  crit: [1, 1, 1, 2],
  critDmg: [4, 4, 5, 7],
  hpPct: [2, 2, 3, 4],
  def: [1, 1, 2, 3],
  area: [2, 3, 3, 5],
  duration: [2, 3, 3, 5],
  cooldown: [1, 1, 1, 2],
  spd: [1, 1, 1, 2],
  luck: [2, 3, 4, 6],
  regen: [0.2, 0.2, 0.3, 0.5],
  growth: [1, 2, 2, 3],
  lifesteal: [0.2, 0.2, 0.3, 0.5],
} satisfies Partial<Record<GearStat, readonly number[]>>;

interface ExtraVessel {
  vessel: keyof typeof EXTRA_VESSELS;
  stat: keyof typeof EXTRA_STEPS;
  /** Huyệt mà kỳ kinh rẽ ra. */
  from: string;
}
interface Extra {
  vessels: readonly [ExtraVessel, ExtraVessel];
  /** Chỉ số của Nê Hoàn Cung, huyệt cần thông cả hai kỳ kinh. */
  crown: S[];
}

const EXTRA: Record<string, Extra> = {
  "kiem-tu": {
    vessels: [
      { vessel: "xung", stat: "critDmg", from: "menh-mon" },
      { vessel: "duong-kieu", stat: "spd", from: "quan-nguyen" },
    ],
    crown: [
      { stat: "crit", value: 3 },
      { stat: "critDmg", value: 10 },
    ],
  },
  "hoa-phap-tu": {
    vessels: [
      { vessel: "xung", stat: "area", from: "van-mon" },
      { vessel: "duong-duy", stat: "might", from: "dia-thuong" },
    ],
    crown: [
      { stat: "might", value: 5 },
      { stat: "area", value: 6 },
    ],
  },
  "the-tu": {
    vessels: [
      { vessel: "doi", stat: "def", from: "trung-phu" },
      { vessel: "xung", stat: "hpPct", from: "thua-khap" },
    ],
    crown: [
      { stat: "hpPct", value: 6 },
      { stat: "def", value: 4 },
    ],
  },
  "loi-tu": {
    vessels: [
      { vessel: "duong-duy", stat: "crit", from: "van-mon" },
      { vessel: "duong-kieu", stat: "cooldown", from: "khuc-cot" },
    ],
    crown: [
      { stat: "cooldown", value: 2 },
      { stat: "crit", value: 3 },
    ],
  },
  "phu-tu": {
    vessels: [
      { vessel: "am-duy", stat: "area", from: "hiep-bach" },
      { vessel: "doi", stat: "luck", from: "ha-quan" },
    ],
    crown: [
      { stat: "area", value: 6 },
      { stat: "cooldown", value: 2 },
    ],
  },
  "tran-tu": {
    vessels: [
      { vessel: "am-duy", stat: "duration", from: "hiep-bach" },
      { vessel: "doi", stat: "area", from: "ha-quan" },
    ],
    crown: [
      { stat: "duration", value: 8 },
      { stat: "area", value: 5 },
    ],
  },
  "dan-tu": {
    vessels: [
      { vessel: "am-kieu", stat: "regen", from: "thai-uyen" },
      { vessel: "am-duy", stat: "growth", from: "tuc-tam-ly" },
    ],
    crown: [
      { stat: "regen", value: 0.5 },
      { stat: "growth", value: 5 },
    ],
  },
  "ngu-thu-su": {
    vessels: [
      { vessel: "am-kieu", stat: "hpPct", from: "van-mon" },
      { vessel: "duong-kieu", stat: "might", from: "dia-thuong" },
    ],
    crown: [
      { stat: "might", value: 5 },
      { stat: "spd", value: 3 },
    ],
  },
  "phat-tu": {
    vessels: [
      { vessel: "am-duy", stat: "def", from: "hiep-bach" },
      { vessel: "am-kieu", stat: "regen", from: "khi-hai" },
    ],
    crown: [
      { stat: "hpPct", value: 6 },
      { stat: "regen", value: 0.5 },
    ],
  },
  "ma-tu": {
    vessels: [
      { vessel: "xung", stat: "lifesteal", from: "xich-trach" },
      { vessel: "duong-duy", stat: "might", from: "dau-duy" },
    ],
    crown: [
      { stat: "lifesteal", value: 0.5 },
      { stat: "might", value: 5 },
    ],
  },
  "thuy-tu": {
    vessels: [
      { vessel: "am-kieu", stat: "spd", from: "thai-uyen" },
      { vessel: "duong-duy", stat: "might", from: "tuc-tam-ly" },
    ],
    crown: [
      { stat: "spd", value: 3 },
      { stat: "cooldown", value: 2 },
    ],
  },
  "bang-tu": {
    vessels: [
      { vessel: "am-duy", stat: "area", from: "thien-phu" },
      { vessel: "xung", stat: "critDmg", from: "giap-xa" },
    ],
    crown: [
      { stat: "area", value: 6 },
      { stat: "critDmg", value: 10 },
    ],
  },
  "hon-don-tu": {
    vessels: [
      { vessel: "doi", stat: "duration", from: "thien-phu" },
      { vessel: "xung", stat: "might", from: "giap-xa" },
    ],
    crown: [
      { stat: "might", value: 5 },
      { stat: "area", value: 5 },
    ],
  },
};
const DEFAULT_EXTRA: Extra = {
  vessels: [
    { vessel: "xung", stat: "might", from: "thien-phu" },
    { vessel: "doi", stat: "hpPct", from: "giap-xa" },
  ],
  crown: [{ stat: "might", value: 5 }],
};

/** Một đường kinh theo thứ tự huyệt, để vẽ hình và ghi tên đường. */
export interface MeridianVessel {
  readonly name: string;
  /** Huyệt mà đường này đi ra. */
  readonly from: string;
  readonly nodes: readonly string[];
}

/** Bốn đường kinh chính rồi hai kỳ kinh của một tu sĩ. */
export const meridianVessels = (characterId: string): MeridianVessel[] => [
  ...BRANCHES.map((b) => ({ name: b.name, from: "dan-dien", nodes: b.names.map(slug) })),
  ...(EXTRA[characterId] ?? DEFAULT_EXTRA).vessels.map((v) => ({
    name: EXTRA_VESSELS[v.vessel].name,
    from: v.from,
    nodes: EXTRA_VESSELS[v.vessel].points.map(slug),
  })),
];

export function meridianNodes(characterId: string): MeridianNode[] {
  const nodes: MeridianNode[] = [
    {
      id: "dan-dien",
      name: "Đan Điền",
      requires: [],
      cost: 1,
      stats: [{ stat: "hp", value: 10 }],
    },
  ];
  const ends: string[] = [];
  for (const b of BRANCHES) {
    let prev = "dan-dien";
    b.names.forEach((name, i) => {
      const id = slug(name);
      nodes.push({
        id,
        name,
        requires: [prev],
        cost: COSTS[i] ?? 4,
        stats: b.stats[i] ?? [],
      });
      prev = id;
    });
    ends.push(prev);
  }
  const [a, b] = SIGNATURE[characterId] ?? DEFAULT_SIGNATURE;
  const [up, right, down, left] = ends as [string, string, string, string];
  nodes.push(
    { id: "thien-mon", name: "Thiên Môn", requires: [up, right], cost: 5, stats: a },
    { id: "dia-ho", name: "Địa Hộ", requires: [down, left], cost: 5, stats: b },
  );
  const { vessels, crown } = EXTRA[characterId] ?? DEFAULT_EXTRA;
  const extraEnds = vessels.map((v) => {
    let prev = v.from;
    EXTRA_VESSELS[v.vessel].points.forEach((name, i) => {
      const id = slug(name);
      nodes.push({
        id,
        name,
        requires: [prev],
        cost: EXTRA_COSTS[i] ?? 4,
        stats: [{ stat: v.stat, value: EXTRA_STEPS[v.stat][i] ?? 1 }],
      });
      prev = id;
    });
    return prev;
  });
  nodes.push({
    id: "ne-hoan-cung",
    name: "Nê Hoàn Cung",
    requires: extraEnds,
    cost: 6,
    stats: crown,
  });
  return nodes;
}

/** Kinh mạch đồ của mọi tu sĩ: 36 huyệt mỗi người. */
export const MERIDIAN_TREES: readonly MeridianTree[] = CHARACTERS.map((c) => ({
  characterId: c.id,
  nodes: meridianNodes(c.id),
}));
