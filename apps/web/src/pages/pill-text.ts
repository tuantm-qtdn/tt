import {
  BREAKTHROUGH_RULES,
  GAME_DATA,
  GEAR_STAT_INFO,
  type Recipe,
  pillBuffValue,
  type QualityId,
  supportValue,
} from "@tt/shared";

const num = (v: number) => (Math.round(v * 10) / 10).toLocaleString("vi-VN");

/** Tác dụng của một viên đan hỗ trợ độ kiếp. */
export function supportText(code: string, quality: QualityId): string {
  const v = supportValue({ code, quality });
  if (!v) return "";
  const pct = `${num(v.value * 100)}%`;
  return v.stat === "chance"
    ? `Tỉ lệ độ kiếp +${pct}`
    : `Độ kiếp thất bại thì mất ít hơn ${pct} tu vi, không bị Tâm ma`;
}

/** Mô tả hiệu dụng một viên đan ở phẩm cho trước. */
export function pillEffectText(recipe: Recipe, quality: QualityId): string {
  const e = recipe.effect;
  switch (e.kind) {
    case "cultivation":
      return `Cộng tu vi bằng ${num(e.pct)}% tu vi cần ở bậc hiện tại (nhân theo phẩm, giảm khi đan độc cao)`;
    case "breakthrough":
      return "Dùng khi độ kiếp lên đại cảnh giới";
    case "tribulation":
      return supportText(recipe.id, quality);
    case "buff": {
      const info = GEAR_STAT_INFO[e.stat];
      return `${e.runs} trận kế tiếp: ${info.name} +${num(pillBuffValue(e.value, quality))}${info.pct ? "%" : ""}`;
    }
    case "cleanse":
      return `Xóa Tâm ma (${BREAKTHROUGH_RULES.heartDemon.damagePct}% sát thương) của một tu sĩ, phẩm nào cũng như nhau`;
    case "reroot":
      return "Roll lại linh căn";
  }
}

export const herbName = (id: string) => GAME_DATA.herbs.find((h) => h.id === id)?.name ?? id;
export const recipeOf = (id: string) => GAME_DATA.recipes.find((r) => r.id === id);
