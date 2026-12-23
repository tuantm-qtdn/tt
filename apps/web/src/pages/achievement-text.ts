import type { CurrencyCode } from "@tt/shared";

/** Loại thưởng của thành tựu; mã tiền cũng là khóa icon nhỏ. */
export const REWARD_KINDS: readonly { code: CurrencyCode; name: string }[] = [
  { code: "linh-thach", name: "linh thạch" },
  { code: "ngo-dao", name: "ngộ đạo" },
  { code: "tinh-thiet", name: "tinh thiết" },
];

/** "+300 linh thạch, +10 ngộ đạo"; bỏ qua loại không có. */
export function rewardText(reward: Readonly<Record<string, unknown>>): string {
  return REWARD_KINDS.flatMap(({ code, name }) => {
    const n = reward[code];
    return typeof n === "number" && n > 0 ? [`+${n.toLocaleString("vi-VN")} ${name}`] : [];
  }).join(", ");
}
