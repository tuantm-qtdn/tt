import { describe, expect, it } from "vitest";
import {
  activeLegendary,
  AURAS,
  computeStats,
  COSMETICS,
  cosmeticLevel,
  cosmeticStep,
  EMPTY_WARDROBE,
  FX_MANIFEST,
  GAME_DATA,
  legendaryStep,
  lookOf,
  OUTFIT_TIERS,
  outfitLevels,
  OUTFITS,
  outfitsOf,
  phantomsAdvanced,
  phantomStep,
  PlayerRunStatsSchema,
  REALMS,
  robeStep,
  shardsFor,
  shardTarget,
  WARDROBE_RULES,
} from "../src/index.ts";

const [sword, crane] = outfitsOf("kiem-tu") as [(typeof OUTFITS)[number], (typeof OUTFITS)[number]];
const LEGENDARY_LEVEL = outfitLevels(sword).weapon;

describe("dữ liệu ngoại trang", () => {
  it("mỗi tu sĩ mỗi đợt một bộ, mã không trùng nhau hay trùng mã khác", () => {
    for (const c of GAME_DATA.characters)
      expect(
        outfitsOf(c.id).map((o) => o.tier),
        c.id,
      ).toEqual([1, 2]);
    for (const c of GAME_DATA.characters)
      expect(
        outfitsOf(c.id).flatMap((o) => o.phantoms),
        c.id,
      ).toHaveLength(3);
    expect(OUTFITS).toHaveLength(GAME_DATA.characters.length * 2);
    expect(new Set(OUTFITS.map((o) => o.id)).size).toBe(OUTFITS.length);
    expect(new Set(COSMETICS.map((c) => c.id)).size).toBe(COSMETICS.length);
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

  it("nơi săn mảnh và giới trong điều kiện đều có thật", () => {
    const zones = new Set(GAME_DATA.zones.map((z) => z.id));
    const hunts = OUTFITS.filter((o) => o.tier === 2).map((o) => o.weapon.huntZone ?? "");
    const needs = COSMETICS.flatMap((c) => (c.need.kind === "zone" ? [c.need.zoneId] : []));
    expect(new Set(hunts).size).toBe(hunts.length);
    expect([...hunts, ...needs].filter((z) => !zones.has(z))).toEqual([]);
  });

  it("hiệu ứng của vũ khí và hào quang có trong FX_MANIFEST", () => {
    const keys = new Set(FX_MANIFEST.map((f) => f.key));
    const used = [...OUTFITS.map((o) => o.weapon.proc.fx), ...AURAS.map((a) => a.fx)];
    expect(used.filter((k) => !keys.has(k))).toEqual([]);
  });
});

describe("mở rồi còn phải xong điều kiện", () => {
  it("pháp y: đủ cảnh giới mới mở, đủ Đạo tâm mới nhận; bộ sau khó hơn", () => {
    expect([sword, crane].map((o) => REALMS[outfitLevels(o).robe]?.name)).toEqual([
      "Kết Đan tầng 1",
      "Hóa Thần tầng 1",
    ]);
    for (const o of [sword, crane]) {
      const level = outfitLevels(o).robe;
      const need = OUTFIT_TIERS[o.tier].robeDaoTam;
      expect(robeStep(o, level - 1, need)).toMatchObject({ open: false, ready: false });
      expect(robeStep(o, level, need - 1)).toMatchObject({ open: true, ready: false });
      expect(robeStep(o, level, need)).toMatchObject({ open: true, ready: true });
    }
    // Không đòi nhiều thử thách hơn số tu sĩ có.
    for (const c of GAME_DATA.characters)
      expect(GAME_DATA.daoTam.filter((d) => d.characterId === c.id).length).toBeGreaterThanOrEqual(
        OUTFIT_TIERS[2].robeDaoTam,
      );
  });

  it("vũ khí: đủ cảnh giới mới mở, đủ mảnh mới đúc; bộ sau khó hơn", () => {
    expect([sword, crane].map((o) => REALMS[outfitLevels(o).weapon]?.name)).toEqual([
      "Nguyên Anh tầng 1",
      "Luyện Hư tầng 5",
    ]);
    for (const o of [sword, crane]) {
      const level = outfitLevels(o).weapon;
      const full = { shards: { [o.weapon.id]: OUTFIT_TIERS[o.tier].weaponShards } };
      expect(legendaryStep(o, level - 1, full).ready).toBe(false);
      expect(legendaryStep(o, level, { shards: {} })).toMatchObject({ open: true, ready: false });
      expect(legendaryStep(o, level, full).ready).toBe(true);
    }
  });

  it("vũ khí có nơi săn chỉ mở khi đã vào được giới đó", () => {
    for (const o of OUTFITS) {
      const zone = GAME_DATA.zones.find((z) => z.id === o.weapon.huntZone);
      expect(outfitLevels(o).weapon, o.id).toBeGreaterThanOrEqual(zone?.unlockRealm ?? 0);
    }
  });

  it("mảnh rơi cho vũ khí nào: nơi săn được ưu tiên, xong một cây thì sang cây kia", () => {
    const high = outfitLevels(crane).weapon;
    const hunt = crane.weapon.huntZone!;
    const none = { owned: [] as string[], shards: {} };
    const at = (level: number, w: typeof none, mode: string, zone: string) =>
      shardTarget("kiem-tu", level, w, mode, zone)?.id;
    expect(at(LEGENDARY_LEVEL - 1, none, "hon-don", hunt)).toBeUndefined();
    expect(at(high - 1, none, "hon-don", hunt)).toBe(sword.id);
    expect(at(high, none, "tuyet-dia", hunt)).toBe(crane.id);
    // Tâm ma chưa đủ khó cho đợt hai; giới khác chỉ rơi mảnh đợt đầu.
    expect(at(high, none, "tam-ma", hunt)).toBe(sword.id);
    expect(at(high, none, "hon-don", "thanh-van-son")).toBe(sword.id);
    const forged = { owned: [sword.weapon.id], shards: {} };
    expect(at(high, forged, "hon-don", "thanh-van-son")).toBeUndefined();
    const full = { owned: [], shards: { [crane.weapon.id]: OUTFIT_TIERS[2].weaponShards } };
    expect(at(high, full, "hon-don", hunt)).toBe(sword.id);
    for (const m of ["thuong", "vo-tan", "leo-thap", "ngay"])
      expect(at(high, none, m, hunt), m).toBeUndefined();
  });

  it("đồ dùng chung: đủ điều kiện mà chưa có tu sĩ đủ cảnh giới thì vẫn chưa nhận được", () => {
    const ctx = {
      realmLevel: cosmeticLevel("wing"),
      daoTam: 50,
      towerFloor: 150,
      zones: GAME_DATA.zones.map((z) => ({ zoneId: z.id, mode: "hon-don", cleared: true })),
      spiritStones: 1e6,
    };
    const none = { ...ctx, daoTam: 0, towerFloor: 0, zones: [], spiritStones: 0 };
    for (const c of COSMETICS) {
      expect(cosmeticStep(c, ctx).ready, c.id).toBe(true);
      const low = { ...ctx, realmLevel: cosmeticLevel(c.kind) - 1 };
      expect(cosmeticStep(c, low).ready, c.id).toBe(false);
      expect(cosmeticStep(c, none), c.id).toMatchObject({ open: true, ready: false });
    }
    const snow = AURAS.find((a) => a.id === "tuyet-vu")!;
    const easy = [{ zoneId: "han-bang-coc", mode: "tam-ma", cleared: true }];
    expect(cosmeticStep(snow, { ...ctx, zones: easy }).ready).toBe(false);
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
    // Áo bộ này với vũ khí bộ kia không tính là đủ bộ nào.
    expect(gain({ weapon: crane.weapon.id }, "hon-don")).toEqual([]);
    const two = {
      robe: crane.robe.id,
      weapon: crane.weapon.id,
      owned: [crane.robe.id, crane.weapon.id],
    };
    expect(gain(two, "tuyet-dia")).toEqual([]);
    expect(gain(two, "thien-phat")).toEqual(["tien-hac"]);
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
    expect(lookOf("kiem-tu", worn)).toMatchObject({ weapon: "tinh-ha", phantom: "tinh-long" });
    expect(lookOf("kiem-tu", { ...worn, phantom: "kiem-luan" }).phantom).toBe("kiem-luan");
    expect(lookOf("kiem-tu", { ...worn, hideWeapon: true })).toMatchObject({
      weapon: null,
      phantom: "tinh-long",
    });
    expect(lookOf("kiem-tu", { ...worn, robe: null }).phantom).toBeNull();
    expect(lookOf("kiem-tu", { ...worn, phantom: null }).phantom).toBeNull();
    expect(lookOf("ma-tu", worn)).toMatchObject({ robe: null, weapon: null, phantom: null });
  });

  it("áo và vũ khí khác bộ vẫn hiện cả hai, nhưng không có pháp tướng của bộ nào", () => {
    const mixed = { ...worn, weapon: crane.weapon.id };
    expect(lookOf("kiem-tu", mixed)).toMatchObject({
      robe: "tinh-ha",
      weapon: "bach-hac",
      phantom: null,
    });
    const whole = { ...mixed, robe: crane.robe.id };
    expect(lookOf("kiem-tu", whole).phantom).toBeNull();
    expect(lookOf("kiem-tu", { ...whole, phantom: "tien-hac" }).phantom).toBe("tien-hac");
  });

  it("cánh, vệt chân, hào quang chỉ hiện đúng ô của mình", () => {
    const right = { aura: "nhat-thuc", wing: "hac-vu", trail: "sinh-lien" };
    expect(lookOf("kiem-tu", { ...EMPTY_WARDROBE, ...right })).toMatchObject(right);
    const wrong = { aura: "hac-vu", wing: "sinh-lien", trail: "nhat-thuc" };
    expect(lookOf("kiem-tu", { ...EMPTY_WARDROBE, ...wrong })).toMatchObject({
      aura: null,
      wing: null,
      trail: null,
    });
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
