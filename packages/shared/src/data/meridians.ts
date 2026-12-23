import { CHARACTERS } from "./characters.ts";
import type { GearStat, MasteryRules, MeridianNode, MeridianTree } from "./schema.ts";

export const MASTERY_RULES: MasteryRules = { base: 300, exponent: 1.5, maxLevel: 70 };

type S = { stat: GearStat; value: number };
const COSTS = [1, 1, 2, 2, 3, 4];

/** Bốn đường kinh, mỗi đường 6 huyệt đi ra từ Đan Điền. */
const BRANCHES: { dx: number; dy: number; names: string[]; stats: S[][] }[] = [
  {
    // Thủ Thái Âm: sinh lực, đi lên
    dx: 0,
    dy: -1,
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
    // Túc Dương Minh: công, đi sang phải
    dx: 1,
    dy: 0,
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
    // Đốc mạch: bạo kích, đi xuống
    dx: 0,
    dy: 1,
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
    // Nhâm mạch: cơ duyên, đi sang trái
    dx: -1,
    dy: 0,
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
};
const DEFAULT_SIGNATURE: [S[], S[]] = [
  [{ stat: "might", value: 8 }],
  [
    { stat: "hpPct", value: 8 },
    { stat: "luck", value: 5 },
  ],
];

export function meridianNodes(characterId: string): MeridianNode[] {
  const nodes: MeridianNode[] = [
    {
      id: "dan-dien",
      name: "Đan Điền",
      requires: [],
      cost: 1,
      stats: [{ stat: "hp", value: 10 }],
      x: 0,
      y: 0,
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
        x: b.dx * (i + 1),
        y: b.dy * (i + 1),
      });
      prev = id;
    });
    ends.push(prev);
  }
  const [a, b] = SIGNATURE[characterId] ?? DEFAULT_SIGNATURE;
  const [up, right, down, left] = ends as [string, string, string, string];
  nodes.push(
    { id: "thien-mon", name: "Thiên Môn", requires: [up, right], cost: 5, stats: a, x: 4, y: -4 },
    { id: "dia-ho", name: "Địa Hộ", requires: [down, left], cost: 5, stats: b, x: -4, y: 4 },
  );
  return nodes;
}

/** Kinh mạch đồ của mọi tu sĩ: 27 huyệt mỗi người. */
export const MERIDIAN_TREES: readonly MeridianTree[] = CHARACTERS.map((c) => ({
  characterId: c.id,
  nodes: meridianNodes(c.id),
}));
