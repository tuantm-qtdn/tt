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
 * Nhịp tu luyện đặt theo chặng, mỗi chặng chia đều thành vài tầng. Luyện Khí mỗi tầng một chặng.
 * Độ Kiếp chỉ có 3 chặng vì tầng 9 là đỉnh, không còn tu vi để lên.
 */
const SPLIT = {
  first: [1, 1, 1, 1, 1, 1, 1, 1, 1],
  middle: [2, 2, 2, 3],
  last: [3, 3, 2],
} as const;

/** Tu vi cả chặng: tăng 22% mỗi chặng. Một trận thắng ở giới cấp 1 với Tam linh căn cho khoảng 650. */
const EXP_FIRST = 300;
const EXP_GROWTH = 1.22;
/** Đại Thừa cần thêm 10% tu vi và Độ Kiếp thêm 25%, để hai cảnh giới cuối dài hơn hẳn. */
const EXP_EXTRA: Partial<Record<string, number>> = { "dai-thua": 1.1, "do-kiep": 1.25 };
/** Chỉ số gốc tăng 8% mỗi chặng, chia đều theo tầng, nhân vào chỉ số gốc của trận (run-rules.player). */
const STAT_GROWTH = 1.08;
/**
 * Phần tu vi của tầng 9 bị mất khi độ kiếp thất bại. Từ Trúc Cơ tầng 9 chỉ dài một phần ba chặng cuối,
 * nên mất 60% của tầng là bằng 20% của cả chặng, như ở Luyện Khí.
 */
const FAIL_EXP_LOSS = { first: 0.2, later: 0.6 } as const;

const round10 = (v: number): number => Math.round(v / 10) * 10;
const statAt = (step: number): number => Math.round(STAT_GROWTH ** step * 1000) / 1000;

function buildRealms(): Realm[] {
  const out: Realm[] = [];
  let step = 0;
  MAJORS.forEach((major, majorIndex) => {
    const isLast = majorIndex === MAJORS.length - 1;
    const split = majorIndex === 0 ? SPLIT.first : isLast ? SPLIT.last : SPLIT.middle;
    const add = (expToNext: number, statMultiplier: number) => {
      const stage = out.length % STAGES_PER_MAJOR;
      out.push({
        level: out.length,
        major: major.id,
        majorName: major.name,
        stage,
        name: `${major.name} tầng ${stage + 1}`,
        expToNext,
        statMultiplier,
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
    };
    for (const parts of split) {
      const total = round10(EXP_FIRST * EXP_GROWTH ** step * (EXP_EXTRA[major.id] ?? 1));
      const each = round10(total / parts);
      for (let i = 0; i < parts; i++)
        // Tầng cuối chặng nhận phần lẻ, để tổng đúng bằng cả chặng.
        add(i === parts - 1 ? total - each * (parts - 1) : each, statAt(step + i / parts));
      step++;
    }
    if (isLast) add(0, statAt(step));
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
