import { describe, expect, it } from "vitest";
import {
  bestLoadout,
  characterElement,
  characterSheet,
  computeStats,
  ELEMENTS,
  type ElementId,
  type EquippedGear,
  GAME_DATA,
  GameState,
  GEAR_ELEMENT,
  GEAR_SLOTS,
  type GearSlot,
  QUALITIES,
  Rng,
  rollDrop,
  RUN_REWARDS,
  ZONES,
} from "../src/index.ts";

const ID = GAME_DATA.characters[0]!.id;
const OWN = characterElement(GAME_DATA.characters[0]!)!;
const OTHER = ELEMENTS.find((e) => e.id !== OWN)!.id;
const gear = (n: number, element: ElementId | null): EquippedGear[] =>
  Array.from({ length: n }, () => ({
    templateId: "",
    enhanceLevel: 0,
    main: [{ stat: "atk", value: 100 }],
    affixes: [],
    talent: null,
    element,
  }));
const atk = (g: EquippedGear[]) =>
  computeStats({ realmLevel: 10, buffs: [], gear: g, characterId: ID }, GAME_DATA).atk;

const player = GameState.parse({
  player: {
    name: "Vân Tiêu",
    pillToxicity: 0,
    version: 1,
    currencies: { "linh-thach": 0, "ngo-dao": 0, "tinh-thiet": 0, "thap-an": 0 },
    characters: GAME_DATA.characters.map((c) => ({
      id: c.id,
      unlocked: true,
      realmLevel: 9,
      cultivationExp: 0,
      techniques: ["canh-kim-quyet"],
      masteryExp: 0,
      spiritRoot: { elements: ["kim"], rerollsLeft: 0 },
    })),
    zones: [],
    activeRun: null,
    buffs: [{ code: "tam-ma", value: -20, runsLeft: 1 }],
    stacks: [],
    techniques: [{ techniqueId: "canh-kim-quyet", quality: "linh", layer: 3 }],
  },
}).player;

describe("trang bị có hệ", () => {
  it("cùng hệ tu sĩ thì nhân công theo số món, có trần; khác hệ hay không hệ thì không", () => {
    const one = 1 + GEAR_ELEMENT.atkPct / 100;
    const cap = 1 + (GEAR_ELEMENT.atkPct * GEAR_ELEMENT.maxPieces) / 100;
    expect(atk(gear(1, OWN)) / atk(gear(1, null))).toBeCloseTo(one, 2);
    expect(atk(gear(GEAR_SLOTS.length, OWN)) / atk(gear(GEAR_SLOTS.length, null))).toBeCloseTo(
      cap,
      2,
    );
    expect(atk(gear(3, OTHER))).toBe(atk(gear(3, null)));
  });

  it("đồ rơi hiếm khi có hệ, có thì thường là hệ của giới", () => {
    const zone = ZONES[0]!;
    const rng = Rng.fromSeed("he");
    const n = 12000;
    const drops = Array.from({ length: n }, () =>
      rollDrop(rng, { quality: "linh", itemLevel: 10, zoneId: zone.id }),
    );
    const withElement = drops.filter((d) => d.element !== null);
    const home = withElement.filter((d) => d.element === zone.element);
    const { elementChance, zoneElementShare } = RUN_REWARDS.gear;
    expect(Math.abs(withElement.length / n - elementChance.linh)).toBeLessThan(0.015);
    expect(Math.abs(home.length / withElement.length - zoneElementShare)).toBeLessThan(0.08);
    expect(new Set(withElement.map((d) => d.element)).size).toBe(ELEMENTS.length);
  });

  it("phẩm càng cao càng dễ có hệ", () => {
    const chances = QUALITIES.map((q) => RUN_REWARDS.gear.elementChance[q.id]);
    expect(chances).toEqual([...chances].sort((a, b) => a - b));
  });

  it("hệ nào cũng có giới để săn", () => {
    for (const e of ELEMENTS) expect(ZONES.some((z) => z.element === e.id)).toBe(true);
  });

  it("mặc nhanh chọn món cùng hệ khi các chỉ số bằng nhau", () => {
    const slot: GearSlot = GEAR_SLOTS[0]!.id;
    const [plain, own] = [gear(1, null)[0]!, gear(1, OWN)[0]!].map((g) => ({ ...g, slot }));
    expect(bestLoadout([plain!], [plain!, own!], (g) => atk([...g]), GAME_DATA)).toEqual([own]);
  });

  it("bảng chỉ số tính phần này vào nguồn trang bị", () => {
    const from = (e: ElementId | null, source: string) =>
      characterSheet(player!, ID, gear(2, e), GAME_DATA).sources.find((s) => s.source === source)!
        .values.atk;
    expect(from(OWN, "gear")).toBeGreaterThan(from(null, "gear"));
    expect(from(OWN, "root")).toBeCloseTo(
      from(null, "root") * (1 + (2 * GEAR_ELEMENT.atkPct) / 100),
      0,
    );
  });
});
