import { GAME_DATA } from "@tt/shared";
import { describe, expect, it } from "vitest";
import atlas from "../public/sprites/atlas.json" with { type: "json" };
import { DOLL_ACTIONS, dollAnim, dollFrames, DOLLS } from "../src/game/doll-anim.ts";
import { GAIT_IDS } from "../src/game/gaits.ts";
import { ICON_SHEETS, ITEM_SHEET } from "../src/game/icon-sheets.ts";
import {
  characterSprite,
  GROUNDS,
  hasSprite,
  spriteFacing,
  SPRITES,
} from "../src/game/sprite-manifest.ts";
import { projectileTexture } from "../src/game/visuals.ts";

describe("sprite-manifest", () => {
  it("mọi yêu thú, tu sĩ, đạn thần thông và đạo cụ nền đều có hình", () => {
    const need = [
      ...GAME_DATA.monsters.map((m) => m.id),
      ...GAME_DATA.characters.map((c) => characterSprite(c.id)),
      ...GAME_DATA.activeSkills.map(projectileTexture),
      ...GROUNDS.flatMap((g) => g.props),
    ];
    expect(need.filter((k) => !hasSprite(k))).toEqual([]);
  });

  it("mọi giới đều có nền", () => {
    const have = new Set(GROUNDS.map((g) => g.zoneId));
    expect(GAME_DATA.zones.filter((z) => !have.has(z.id))).toEqual([]);
  });

  it("mỗi khóa hình là duy nhất", () => {
    expect(new Set(SPRITES.map((s) => s.key)).size).toBe(SPRITES.length);
  });

  it("atlas đã bake có đủ khung của manifest", () => {
    expect(Object.keys(atlas.frames).sort()).toEqual(SPRITES.map((s) => s.key).sort());
  });

  it("phi kiếm xoay theo hướng bay, cầu lửa thì không", () => {
    expect(spriteFacing("proj-sword")).toBeCloseTo(0);
    expect(spriteFacing("proj-fire")).toBeNull();
  });
});

describe("động tác", () => {
  it("mọi tu sĩ trong dữ liệu đều có dải động tác", () => {
    expect([...DOLLS].sort()).toEqual(GAME_DATA.characters.map((c) => c.id).sort());
  });

  it("các động tác nối nhau kín dải, không trùng khung", () => {
    for (const id of DOLLS) {
      const all = DOLL_ACTIONS.flatMap((a) => dollFrames(id, a));
      expect(all).toEqual(all.map((_, i) => i));
      expect(dollAnim(id, "strike").poses).toHaveLength(dollAnim(id, "attack").poses.length);
    }
  });

  it("dáng đi chỉ ghi mã yêu thú có thật, mỗi mã một dáng", () => {
    const ids = new Set(GAME_DATA.monsters.map((m) => m.id));
    expect(GAIT_IDS.filter((id) => !ids.has(id))).toEqual([]);
  });
});

describe("icon-sheets", () => {
  it("mọi mẫu trang bị đều có hình", () => {
    const missing = GAME_DATA.gearTemplates.filter((g) => !ITEM_SHEET.keys.includes(g.id));
    expect(missing.map((g) => g.id)).toEqual([]);
  });

  it.each(ICON_SHEETS)("$file không trùng khóa", ({ keys }) => {
    expect(new Set(keys).size).toBe(keys.length);
  });
});
