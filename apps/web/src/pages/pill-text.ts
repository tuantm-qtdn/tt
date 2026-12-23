import { GAME_DATA, GEAR_STAT_INFO, type Recipe, pillBuffValue, type QualityId } from "@tt/shared";

const num = (v: number) => (Math.round(v * 10) / 10).toLocaleString("vi-VN");

/** Mô tả hiệu dụng một viên đan ở phẩm cho trước. */
export function pillEffectText(recipe: Recipe, quality: QualityId): string {
  const e = recipe.effect;
  switch (e.kind) {
    case "cultivation":
      return `Cộng tu vi bằng ${num(e.pct)}% tu vi cần ở bậc hiện tại (nhân theo phẩm, giảm khi đan độc cao)`;
    case "breakthrough":
      return "Dùng khi đột phá đại cảnh giới";
    case "buff": {
      const info = GEAR_STAT_INFO[e.stat];
      return `${e.runs} trận kế tiếp: ${info.name} +${num(pillBuffValue(e.value, quality))}${info.pct ? "%" : ""}`;
    }
    case "reroot":
      return "Roll lại linh căn";
  }
}

export const herbName = (id: string) => GAME_DATA.herbs.find((h) => h.id === id)?.name ?? id;
export const recipeOf = (id: string) => GAME_DATA.recipes.find((r) => r.id === id);
