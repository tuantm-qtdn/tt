import type { Realm } from "./schema.ts";

/** 9 đại cảnh giới (mục 1.3). Luyện Khí có 9 tầng, các cảnh giới sau có 4 giai. */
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

const LUYEN_KHI_STAGES = 9;
const STAGES = ["Sơ kỳ", "Trung kỳ", "Hậu kỳ", "Đại viên mãn"] as const;

/**
 * Tu vi cần để lên bậc kế: tăng 22% mỗi bậc, làm tròn tới 10. Một trận thắng ở giới cấp 1
 * với Tam linh căn cho khoảng 650 tu vi, nên bậc đầu cần chừng nửa trận.
 */
const EXP_FIRST = 300;
const EXP_GROWTH = 1.22;
/** Đại Thừa cần thêm 10% tu vi và Độ Kiếp thêm 25%, để hai chặng cuối dài hơn hẳn. */
const EXP_EXTRA: Partial<Record<string, number>> = { "dai-thua": 1.1, "do-kiep": 1.25 };
/** Chỉ số gốc tăng 8% mỗi bậc, nhân vào chỉ số gốc của trận (run-rules.player). */
const STAT_GROWTH = 1.08;

function buildRealms(): Realm[] {
  const out: Realm[] = [];
  MAJORS.forEach((major, majorIndex) => {
    const stages = majorIndex === 0 ? LUYEN_KHI_STAGES : STAGES.length;
    for (let stage = 0; stage < stages; stage++) {
      const level = out.length;
      const stageName = majorIndex === 0 ? `tầng ${stage + 1}` : (STAGES[stage] ?? "");
      out.push({
        level,
        major: major.id,
        majorName: major.name,
        stage,
        name: `${major.name} ${stageName}`,
        expToNext:
          Math.round((EXP_FIRST * EXP_GROWTH ** level * (EXP_EXTRA[major.id] ?? 1)) / 10) * 10,
        statMultiplier: Math.round(STAT_GROWTH ** level * 1000) / 1000,
        // Bậc đầu của một đại cảnh giới chỉ tới được bằng đột phá.
        breakthrough:
          stage === 0 && major.pill !== null
            ? { pill: major.pill, baseChance: major.baseChance }
            : null,
      });
    }
  });
  // Bậc cuối không lên được nữa.
  const last = out[out.length - 1];
  if (last) last.expToNext = 0;
  return out;
}

/** 41 bậc, L = 0..40. `REALMS[L]` là bậc L. */
export const REALMS: readonly Realm[] = buildRealms();

/** Tên đan đột phá, theo đại cảnh giới nó mở (vd "Trúc Cơ Đan"). */
export const BREAKTHROUGH_PILLS: readonly { id: string; name: string }[] = MAJORS.flatMap((m) =>
  m.pill ? [{ id: m.pill, name: `${m.name} Đan` }] : [],
);

/** Đan đột phá cộng 5% mỗi bậc phẩm trên Phàm, tỉ lệ tối đa 95% (mục 1.3). */
export const BREAKTHROUGH_RULES = {
  pillQualityBonus: 0.05,
  maxChance: 0.95,
  failExpLoss: 0.2,
  heartDemon: { code: "tam-ma", damagePct: -20, minutes: 30 },
} as const;
