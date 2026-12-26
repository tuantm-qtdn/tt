import { describe, expect, it } from "vitest";
import {
  bestLoadout,
  checkGameData,
  computeStats,
  type EquippedGear,
  GAME_DATA,
  type GameData,
  type GearSlot,
  generateItem,
  PlayerRunStatsSchema,
  Rng,
  plainGearOfZone,
  rollDrop,
  setOfZone,
  RUN_REWARDS,
  setOf,
  setPieces,
  validateRunResult,
  makeCatalog,
  wornSets,
} from "../src/index.ts";

const gearOf = (setId: string, n: number): EquippedGear[] =>
  setPieces(setId, GAME_DATA)
    .slice(0, n)
    .map((t) => ({ templateId: t.id, enhanceLevel: 0, main: [], affixes: [], talent: null }));
const statsOf = (gear: EquippedGear[]) =>
  computeStats({ realmLevel: 10, buffs: [], gear }, GAME_DATA);

describe("bộ trang bị", () => {
  it("2 món nhân chỉ số, 4 món thêm một hiệu ứng, 3 món thì như 2", () => {
    const [none, one, two, three, four] = [0, 1, 2, 3, 4].map((n) =>
      statsOf(gearOf("bo-huyet-viem", n)),
    );
    expect(one).toEqual(none);
    expect(two!.atk / none!.atk).toBeCloseTo(1.08, 2);
    expect(three).toEqual(two);
    expect(two!.procs).toEqual([]);
    expect(four!.procs.map((p) => p.techniqueId)).toEqual(["bo-huyet-viem"]);
    expect(four!.atk).toBe(two!.atk);
  });

  it("chỉ số có hiệu ứng bộ lưu được vào trận, sát thương của bộ được chấp nhận", () => {
    for (const s of GAME_DATA.gearSets) {
      const stats = statsOf(gearOf(s.id, 4));
      expect(PlayerRunStatsSchema.parse(stats).procs).toEqual(stats.procs);
    }
    const check = validateRunResult(
      {
        status: "dead",
        survivedSec: 100,
        kills: 10,
        elitesKilled: 0,
        bossKilled: false,
        chestsOpened: 0,
        level: 1,
        finalSkills: [],
        damageBySkill: { "bo-tu-loi": 5 },
      },
      { zoneId: "loi-vuc", characterId: "kiem-tu" },
      makeCatalog(GAME_DATA),
    );
    expect(check.ok).toBe(true);
  });

  it("giới nào rơi đúng bộ của giới đó, đúng tỉ lệ; đồ thường không lẫn món của bộ", () => {
    for (const z of GAME_DATA.zones) {
      const rng = Rng.fromSeed(z.id);
      const n = 2000;
      const sets = Array.from({ length: n }, () =>
        setOf(rollDrop(rng, { quality: "pham", itemLevel: 1, zoneId: z.id }).templateId, GAME_DATA),
      ).filter((s) => s !== null);
      expect(sets.every((s) => s.zones.includes(z.id))).toBe(true);
      expect(Math.abs(sets.length / n - RUN_REWARDS.gear.setChance)).toBeLessThan(0.04);
    }
    const rng = Rng.fromSeed("thuong");
    for (let i = 0; i < 300; i++)
      expect(
        setOf(generateItem(rng, { quality: "pham", itemLevel: 1 }).templateId, GAME_DATA),
      ).toBeNull();
  });

  it("mỗi giới rơi một danh sách cố định, đủ 10 ô; mọi mẫu đều có nơi rơi", () => {
    const seen = new Set<string>();
    for (const z of GAME_DATA.zones) {
      const plain = plainGearOfZone(z.id);
      expect(new Set(plain.map((t) => t.slot)).size).toBe(10);
      expect(plain).toHaveLength(10);
      const allowed = new Set([
        ...plain.map((t) => t.id),
        ...setPieces(setOfZone(z.id, GAME_DATA)?.id ?? "", GAME_DATA).map((t) => t.id),
      ]);
      const rng = Rng.fromSeed(`danh-sach-${z.id}`);
      for (let i = 0; i < 300; i++) {
        const { templateId } = rollDrop(rng, { quality: "linh", itemLevel: 5, zoneId: z.id });
        expect(allowed.has(templateId), templateId).toBe(true);
        seen.add(templateId);
      }
    }
    expect(seen.size).toBe(GAME_DATA.gearTemplates.length);
  });

  it("dữ liệu sai thì báo: bộ thiếu món, giới không có bộ", () => {
    const d = JSON.parse(JSON.stringify(GAME_DATA)) as GameData;
    d.gearTemplates = d.gearTemplates.filter((t) => t.id !== "huyet-dao");
    d.gearSets[0]!.zones = ["van-doc-trach"];
    const errs = checkGameData(d).join("\n");
    expect(errs).toMatch(/bo-huyet-viem: cần đúng bốn món/);
    expect(errs).toMatch(/thanh-van-son: phải rơi đúng một bộ/);
  });
});

describe("cách mặc tốt nhất", () => {
  interface G {
    readonly slot: GearSlot;
    readonly templateId: string;
    readonly v: number;
  }
  const viem = setPieces("bo-huyet-viem", GAME_DATA);
  const loose = (slot: GearSlot, v: number): G => ({ slot, v, templateId: `le-${slot}` });
  const worn = viem.map((t) => loose(t.slot, 10));
  /** Điểm từng món cộng lại, đủ 4 món cùng bộ thì thêm `bonus`. */
  const score = (bonus: number) => (gear: readonly G[]) =>
    gear.reduce((s, g) => s + g.v, 0) +
    wornSets(gear, GAME_DATA).filter((s) => s.count >= 4).length * bonus;
  const pieces = viem.map((t): G => ({ slot: t.slot, templateId: t.id, v: 8 }));

  it("thấy bộ 4 món đáng giá dù từng món lẻ đều kém đồ đang mặc", () => {
    const got = bestLoadout(worn, [...worn, ...pieces], score(9), GAME_DATA);
    expect(new Set(got)).toEqual(new Set(pieces));
    expect(bestLoadout(got, [...worn, ...pieces], score(9), GAME_DATA)).toEqual(got);
  });

  it("hiệu ứng không bù nổi thì giữ đồ lẻ", () => {
    expect(bestLoadout(worn, [...worn, ...pieces], score(7), GAME_DATA)).toEqual(worn);
  });
});
