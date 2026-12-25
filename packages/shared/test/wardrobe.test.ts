import { describe, expect, it } from "vitest";
import {
  activeLegendary,
  AURAS,
  auraStep,
  computeStats,
  EMPTY_WARDROBE,
  FX_MANIFEST,
  GAME_DATA,
  LEGENDARY_LEVEL,
  legendaryStep,
  lookOf,
  OUTFITS,
  outfitOf,
  phantomsAdvanced,
  phantomStep,
  PlayerRunStatsSchema,
  REALMS,
  ROBE_LEVEL,
  robeStep,
  shardsFor,
  WARDROBE_RULES,
} from "../src/index.ts";

const sword = outfitOf("kiem-tu")!;

describe("dữ liệu ngoại trang", () => {
  it("mỗi tu sĩ đúng một bộ, mã không trùng nhau hay trùng mã khác", () => {
    expect(OUTFITS.map((o) => o.characterId).sort()).toEqual(
      GAME_DATA.characters.map((c) => c.id).sort(),
    );
    const ids = OUTFITS.flatMap((o) => [o.robe.id, o.weapon.id, ...o.phantoms.map((p) => p.id)]);
    const taken = [
      ...GAME_DATA.techniques,
      ...GAME_DATA.gearTemplates,
      ...GAME_DATA.gearSets,
      ...GAME_DATA.activeSkills,
    ].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((id) => taken.includes(id))).toEqual([]);
  });

  it("hiệu ứng của vũ khí và hào quang có trong FX_MANIFEST", () => {
    const keys = new Set(FX_MANIFEST.map((f) => f.key));
    const used = [...OUTFITS.map((o) => o.weapon.proc.fx), ...AURAS.map((a) => a.fx)];
    expect(used.filter((k) => !keys.has(k))).toEqual([]);
  });
});

describe("mở rồi còn phải xong điều kiện", () => {
  it("pháp y: Kết Đan mới mở, đủ Đạo tâm mới nhận", () => {
    expect(REALMS[ROBE_LEVEL]?.name).toBe("Kết Đan tầng 1");
    const need = WARDROBE_RULES.robeDaoTam;
    expect(robeStep(ROBE_LEVEL - 1, need)).toMatchObject({ open: false, ready: false });
    expect(robeStep(ROBE_LEVEL, need - 1)).toMatchObject({ open: true, ready: false });
    expect(robeStep(ROBE_LEVEL, need)).toMatchObject({ open: true, ready: true });
  });

  it("vũ khí: Nguyên Anh mới mở, đủ mảnh mới đúc", () => {
    expect(REALMS[LEGENDARY_LEVEL]?.name).toBe("Nguyên Anh tầng 1");
    const id = sword.weapon.id;
    const full = { shards: { [id]: WARDROBE_RULES.weaponShards } };
    expect(legendaryStep(LEGENDARY_LEVEL - 1, full, id).ready).toBe(false);
    expect(legendaryStep(LEGENDARY_LEVEL, { shards: {} }, id)).toMatchObject({
      open: true,
      ready: false,
    });
    expect(legendaryStep(LEGENDARY_LEVEL, full, id).ready).toBe(true);
  });

  it("hào quang: đủ điều kiện mà chưa có tu sĩ Kết Đan thì vẫn chưa nhận được", () => {
    const ctx = {
      realmLevel: ROBE_LEVEL,
      daoTam: 50,
      towerFloor: 150,
      zones: [{ zoneId: "han-bang-coc", mode: "hon-don", cleared: true }],
      spiritStones: 1e6,
    };
    const none = { ...ctx, daoTam: 0, towerFloor: 0, zones: [], spiritStones: 0 };
    for (const a of AURAS) {
      expect(auraStep(a, ctx).ready, a.id).toBe(true);
      expect(auraStep(a, { ...ctx, realmLevel: ROBE_LEVEL - 1 }).ready, a.id).toBe(false);
      expect(auraStep(a, none), a.id).toMatchObject({ open: true, ready: false });
    }
    const snow = AURAS.find((a) => a.need.kind === "zone")!;
    const easy = [{ zoneId: "han-bang-coc", mode: "tam-ma", cleared: true }];
    expect(auraStep(snow, { ...ctx, zones: easy }).ready).toBe(false);
  });

  it("pháp tướng: có đủ hai món mới mở, mặc đủ bộ hạ đủ boss mới nhận", () => {
    const need = WARDROBE_RULES.phantomBosses;
    const full = {
      robe: sword.robe.id,
      weapon: sword.weapon.id,
      owned: [sword.robe.id, sword.weapon.id],
      deeds: { "tinh-long": need - 1 },
    };
    expect(
      phantomStep(sword, { owned: [sword.robe.id], deeds: { "tinh-long": need } }, "tinh-long"),
    ).toMatchObject({ open: false, ready: false });
    expect(phantomStep(sword, full, "tinh-long")).toMatchObject({ open: true, ready: false });
    expect(phantomStep(sword, { ...full, deeds: { "tinh-long": need } }, "tinh-long").ready).toBe(
      true,
    );
    const gain = (w: Partial<typeof full>, mode: string) =>
      phantomsAdvanced("kiem-tu", { ...full, ...w }, mode).map((p) => p.id);
    expect(gain({}, "thuong")).toEqual([]);
    expect(gain({}, "leo-thap")).toEqual([]);
    expect(gain({}, "tam-ma")).toEqual(["tinh-long"]);
    expect(gain({}, "thien-phat")).toEqual(["tinh-long", "kiem-luan"]);
    expect(gain({ deeds: { "tinh-long": need } }, "hon-don")).toEqual(["kiem-luan"]);
    expect(gain({ weapon: "" }, "hon-don")).toEqual([]);
  });

  it("mảnh chỉ rơi ở bốn bậc độ khó, khó hơn hoặc giới cao hơn thì nhiều hơn", () => {
    expect(["thuong", "vo-tan", "leo-thap", "ngay", "tu-tao"].map((m) => shardsFor(m, 9))).toEqual([
      0, 0, 0, 0, 0,
    ]);
    const low = ["tam-ma", "tuyet-dia", "thien-phat", "hon-don"].map((m) => shardsFor(m, 1));
    expect(low).toEqual([3, 4, 5, 6]);
    expect(shardsFor("tam-ma", 9)).toBeGreaterThan(shardsFor("tam-ma", 1));
  });
});

describe("mặc ngoại trang", () => {
  const worn = {
    ...EMPTY_WARDROBE,
    robe: sword.robe.id,
    weapon: sword.weapon.id,
    phantom: "tinh-long",
  };

  it("pháp tướng cần đủ hai món, ẩn hình vũ khí vẫn tính", () => {
    expect(lookOf("kiem-tu", worn)).toMatchObject({ weapon: true, phantom: "tinh-long" });
    expect(lookOf("kiem-tu", { ...worn, phantom: "kiem-luan" }).phantom).toBe("kiem-luan");
    expect(lookOf("kiem-tu", { ...worn, hideWeapon: true })).toMatchObject({
      weapon: false,
      phantom: "tinh-long",
    });
    expect(lookOf("kiem-tu", { ...worn, robe: null }).phantom).toBeNull();
    expect(lookOf("kiem-tu", { ...worn, phantom: null }).phantom).toBeNull();
    expect(lookOf("ma-tu", worn)).toMatchObject({ robe: false, weapon: false, phantom: null });
  });

  it("vũ khí chưa đúc thì không có tác dụng", () => {
    expect(activeLegendary(worn)).toBeNull();
    expect(activeLegendary({ ...worn, owned: [sword.weapon.id] })).toBe(sword.weapon.id);
  });

  it("vũ khí truyền thuyết chỉ thêm một chiêu tự phát, không đổi chỉ số", () => {
    const base = { characterId: "kiem-tu", realmLevel: LEGENDARY_LEVEL, buffs: [] };
    const plain = computeStats(base, GAME_DATA);
    const armed = computeStats({ ...base, legendary: sword.weapon.id }, GAME_DATA);
    expect({ ...armed, procs: [] }).toEqual({ ...plain, procs: [] });
    expect(armed.procs.at(-1)).toMatchObject({ techniqueId: sword.weapon.id });
    // Qua server rồi về client vẫn đủ các kiểu đòn mới.
    for (const o of OUTFITS) {
      const s = computeStats({ ...base, legendary: o.weapon.id }, GAME_DATA);
      expect(PlayerRunStatsSchema.parse(s).procs).toEqual(s.procs);
    }
  });
});
