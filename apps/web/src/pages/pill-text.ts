import {
  BREAKTHROUGH_RULES,
  GAME_DATA,
  GEAR_STAT_INFO,
  type Recipe,
  pillBuffValue,
  QUALITIES,
  RECIPE_FIND,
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

/** Như trên nhưng gọn cho thẻ chọn đan. */
export function supportShort(code: string, quality: QualityId): string {
  const v = supportValue({ code, quality });
  if (!v) return "";
  const pct = `${num(v.value * 100)}%`;
  return v.stat === "chance" ? `tỉ lệ +${pct}` : `trượt mất ít hơn ${pct}, không Tâm ma`;
}

/** Tác dụng gọn trong một dòng, cho danh sách đan. */
export function pillShort(recipe: Recipe, quality: QualityId, power = 1): string {
  const e = recipe.effect;
  const tier = QUALITIES.find((x) => x.id === quality);
  const mult = power * (tier?.statMultiplier ?? 1);
  if (e.kind === "cultivation")
    return `Cộng ${num(e.pct * mult)}% tu vi của tầng, tối đa ${num(Math.floor(e.max * mult))}`;
  if (e.kind === "breakthrough")
    return `Bắt buộc, tỉ lệ +${num(BREAKTHROUGH_RULES.pillQualityBonus * 100 * ((tier?.tier ?? 1) - 1))}%`;
  if (e.kind === "tribulation") return supportShort(recipe.id, quality);
  return pillEffectText(recipe, quality, power);
}

/** Mô tả hiệu dụng một viên đan ở phẩm cho trước; `power` là hệ số của đan văn. */
export function pillEffectText(recipe: Recipe, quality: QualityId, power = 1): string {
  const e = recipe.effect;
  const tier = QUALITIES.find((x) => x.id === quality);
  switch (e.kind) {
    case "cultivation":
      return `Cộng tu vi bằng ${num(e.pct * power * (tier?.statMultiplier ?? 1))}% tu vi cần ở tầng hiện tại, tối đa ${num(Math.floor(e.max * power * (tier?.statMultiplier ?? 1)))} tu vi (giảm khi đan độc cao)`;
    case "breakthrough":
      return `Bắt buộc có khi độ kiếp, phẩm này cho tỉ lệ độ kiếp +${num(BREAKTHROUGH_RULES.pillQualityBonus * 100 * ((tier?.tier ?? 1) - 1))}%`;
    case "tribulation":
      return supportText(recipe.id, quality);
    case "buff": {
      const info = GEAR_STAT_INFO[e.stat];
      return `${e.runs} trận kế tiếp: ${info.name} +${num(pillBuffValue(e.value, quality, power))}${info.pct ? "%" : ""}`;
    }
    case "cleanse":
      return `Xóa Tâm ma (${BREAKTHROUGH_RULES.heartDemon.damagePct}% sát thương) của một tu sĩ, phẩm nào cũng như nhau`;
    case "reroot":
      return "Roll lại linh căn của tu sĩ uống";
  }
}

/** Chỗ tìm một đan phương chưa biết. */
export function recipeSource(id: string): string {
  const tier = RECIPE_FIND[id];
  if (tier === undefined) return "Ai cũng biết sẵn.";
  const zone = GAME_DATA.zones.find((z) => z.tier === tier)?.name ?? "";
  return `Boss từ ${zone} trở lên có thể rơi, chắc chắn có một đan phương khi phá đảo giới lần đầu. Rương dược ở Bảo Các cũng có thể ra, sau khi phá đảo ${zone}.`;
}

export const herbName = (id: string) => GAME_DATA.herbs.find((h) => h.id === id)?.name ?? id;
export const recipeOf = (id: string) => GAME_DATA.recipes.find((r) => r.id === id);
