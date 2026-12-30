import { runRank } from "./difficulties.ts";
import { REALMS, STAGES_PER_MAJOR } from "./realms.ts";
import { ZONES } from "./zones.ts";

/**
 * Cảnh giới yêu tộc, cùng thứ tự với 9 đại cảnh giới của tu sĩ, mỗi cảnh giới 9 giai. Bốn tên cuối nằm
 * trên Độ Kiếp: Yêu Tiên là giới 19, 20 ở độ khó cao, ba tên sau để dành.
 */
export const BEAST_MAJORS = [
  "Khai Linh",
  "Ngưng Huyết",
  "Yêu Đan",
  "Hóa Hình",
  "Yêu Tướng",
  "Yêu Vương",
  "Yêu Hoàng",
  "Yêu Thánh",
  "Yêu Tổ",
  "Yêu Tiên",
  "Huyền Yêu",
  "Kim Yêu",
  "Yêu Đế",
] as const;

const STAGE_NAMES = ["nhất", "nhị", "tam", "tứ", "ngũ", "lục", "thất", "bát", "cửu"] as const;

/**
 * Bậc cảnh giới (cùng thang với REALMS) của boss theo bậc trận (runRank). Trận đầu là Luyện Khí tầng 6,
 * giới 18 ở Hỗn Độn (bậc 22) là Độ Kiếp tầng 9: gần với cảnh giới bot có khi phá đảo từng chỗ.
 * Chỉ để hiển thị, sức yêu thú tính ở ladder.ts.
 */
const FIRST_BOSS = 5;
const PER_RANK = 75 / 21;
/** Yêu thú thường và tinh anh kém boss cùng trận ngần này giai. */
const BELOW_BOSS = { normal: 4, elite: 2, boss: 0 } as const;

export interface BeastRealm {
  /** Bậc trên thang REALMS; quá bậc cuối là trên Độ Kiếp. */
  readonly level: number;
  /** Ví dụ "Hóa Hình cửu giai". */
  readonly name: string;
  /** Cảnh giới tu sĩ ngang với nó, ví dụ "Nguyên Anh tầng 9". */
  readonly equal: string;
}

export function beastRealmAt(level: number): BeastRealm {
  const at = Math.min(Math.max(0, level), BEAST_MAJORS.length * STAGES_PER_MAJOR - 1);
  const major = BEAST_MAJORS[Math.floor(at / STAGES_PER_MAJOR)] ?? "";
  return {
    level: at,
    name: `${major} ${STAGE_NAMES[at % STAGES_PER_MAJOR] ?? ""} giai`,
    equal: REALMS[at]?.name ?? `trên ${REALMS.at(-1)?.majorName ?? ""}`,
  };
}

/** Cảnh giới của yêu thú ở một giới. Chế độ không có độ khó tính như Lịch luyện. */
export function beastRealm(
  zoneId: string,
  mode: string,
  kind: keyof typeof BELOW_BOSS,
): BeastRealm {
  const tier = ZONES.find((z) => z.id === zoneId)?.tier ?? 1;
  const rank = runRank(mode, tier) ?? tier;
  return beastRealmAt(Math.round(FIRST_BOSS + (rank - 1) * PER_RANK) - BELOW_BOSS[kind]);
}
