import type { Realm } from "./schema.ts";

/** 9 đại cảnh giới (mục 1.3). Mỗi cảnh giới có 9 tầng. */
const MAJORS = [
  { id: "luyen-khi", name: "Luyện Khí", pill: null, baseChance: 1 },
  { id: "truc-co", name: "Trúc Cơ", pill: "truc-co-dan", baseChance: 0.9 },
  { id: "ket-dan", name: "Kết Đan", pill: "ket-dan-dan", baseChance: 0.83 },
  { id: "nguyen-anh", name: "Nguyên Anh", pill: "nguyen-anh-dan", baseChance: 0.76 },
  { id: "hoa-than", name: "Hóa Thần", pill: "hoa-than-dan", baseChance: 0.69 },
  { id: "luyen-hu", name: "Luyện Hư", pill: "luyen-hu-dan", baseChance: 0.61 },
  { id: "hop-the", name: "Hợp Thể", pill: "hop-the-dan", baseChance: 0.54 },
  { id: "dai-thua", name: "Đại Thừa", pill: "dai-thua-dan", baseChance: 0.47 },
  { id: "do-kiep", name: "Độ Kiếp", pill: "do-kiep-dan", baseChance: 0.4 },
] as const;

export const STAGES_PER_MAJOR = 9;

/**
 * Tu vi: trong một cảnh giới, tầng sau cần nhiều hơn tầng trước `growth` lần. Từ Kết Đan cả cảnh giới
 * gấp EXP_MAJOR_GROWTH lần cảnh giới trước, chia đều theo cấp số nhân qua 9 tầng. Hai cảnh giới đầu và
 * Độ Kiếp có nhịp riêng nhưng vẫn không có tầng nào thấp hơn tầng ngay trước.
 * Một trận thắng ở giới cấp 1 với Tam linh căn cho khoảng 400.
 */
const EXP_MAJOR_GROWTH = 1.22 ** 4;
const EXP_KET_DAN = 1673;
const EXP_OWN: Partial<Record<string, { first: number; growth: number }>> = {
  "luyen-khi": { first: 450, growth: 1.125 },
  "truc-co": { first: 1170, growth: 1.044 },
  // Tầng 9 là đỉnh nên chỉ có 8 tầng cần tu vi, và dài hơn hẳn các cảnh giới trước.
  "do-kiep": { first: 210_900, growth: 1.072 },
};
/** Đại Thừa cần thêm 10% tu vi. */
const EXP_EXTRA: Partial<Record<string, number>> = { "dai-thua": 1.1 };

/**
 * Chỉ số gốc tăng 8% mỗi chặng, chia đều theo tầng, nhân vào chỉ số gốc của trận (run-rules.player).
 * Luyện Khí mỗi tầng một chặng; các cảnh giới sau 4 chặng, Độ Kiếp 3 chặng rồi tới đỉnh.
 */
const STAT_GROWTH = 1.08;
const STAT_SPLIT = {
  first: [1, 1, 1, 1, 1, 1, 1, 1, 1],
  middle: [2, 2, 2, 3],
  last: [3, 3, 2, 1],
} as const;
/** Phần tu vi của tầng 9 bị mất khi độ kiếp thất bại, lần lên Trúc Cơ và các lần sau. */
const FAIL_EXP_LOSS = { first: 0.2, later: 0.4 } as const;

const expAt = (major: number, stage: number): number => {
  const id = MAJORS[major]?.id ?? "";
  const { first, growth } = EXP_OWN[id] ?? {
    first: EXP_KET_DAN * EXP_MAJOR_GROWTH ** (major - 2) * (EXP_EXTRA[id] ?? 1),
    growth: EXP_MAJOR_GROWTH ** (1 / STAGES_PER_MAJOR),
  };
  return Math.round((first * growth ** stage) / 10) * 10;
};
const statAt = (step: number): number => Math.round(STAT_GROWTH ** step * 1000) / 1000;

function buildRealms(): Realm[] {
  const out: Realm[] = [];
  let step = 0;
  MAJORS.forEach((major, majorIndex) => {
    const isLast = majorIndex === MAJORS.length - 1;
    const split =
      majorIndex === 0 ? STAT_SPLIT.first : isLast ? STAT_SPLIT.last : STAT_SPLIT.middle;
    for (const parts of split) {
      for (let i = 0; i < parts; i++) {
        const stage = out.length % STAGES_PER_MAJOR;
        out.push({
          level: out.length,
          major: major.id,
          majorName: major.name,
          stage,
          name: `${major.name} tầng ${stage + 1}`,
          expToNext: isLast && stage === STAGES_PER_MAJOR - 1 ? 0 : expAt(majorIndex, stage),
          statMultiplier: statAt(step + i / parts),
          // Tầng đầu của một đại cảnh giới chỉ tới được bằng đột phá.
          breakthrough:
            stage === 0 && major.pill !== null
              ? {
                  pill: major.pill,
                  baseChance: major.baseChance,
                  failExpLoss: majorIndex === 1 ? FAIL_EXP_LOSS.first : FAIL_EXP_LOSS.later,
                }
              : null,
        });
      }
      step++;
    }
  });
  return out;
}

/** 81 bậc, L = 0..80. `REALMS[L]` là bậc L. */
export const REALMS: readonly Realm[] = buildRealms();

/** Bậc của một tầng, ví dụ `realmLevelOf("ket-dan", 5)`. Tầng đếm từ 1. */
export function realmLevelOf(major: (typeof MAJORS)[number]["id"], stage: number): number {
  const i = MAJORS.findIndex((m) => m.id === major);
  if (i < 0 || stage < 1 || stage > STAGES_PER_MAJOR)
    throw new RangeError(`không có ${major} tầng ${stage}`);
  return i * STAGES_PER_MAJOR + stage - 1;
}

/** Tên đan đột phá, theo đại cảnh giới nó mở (vd "Trúc Cơ Đan"). */
export const BREAKTHROUGH_PILLS: readonly { id: string; name: string }[] = MAJORS.flatMap((m) =>
  m.pill ? [{ id: m.pill, name: `${m.name} Đan` }] : [],
);

/** Đan đột phá cộng 5% mỗi bậc phẩm trên Phàm, tỉ lệ tối đa 95% (mục 1.3). */
export const BREAKTHROUGH_RULES = {
  pillQualityBonus: 0.05,
  maxChance: 0.95,
  heartDemon: { code: "tam-ma", damagePct: -20, minutes: 30 },
} as const;
