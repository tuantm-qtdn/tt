import { describe, expect, it } from "vitest";
import {
  bestUpgrades,
  characterSheet,
  type ElementId,
  GAME_DATA,
  GameState,
  gearWith,
  generateItem,
  Rng,
  SHEET_STATS,
  type SheetItem,
} from "../src/index.ts";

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
}).player!;

const item = (id: string, over: Partial<SheetItem> = {}): SheetItem => ({
  id,
  templateId: "thiet-kiem",
  slot: "weapon",
  enhanceLevel: 0,
  main: [{ stat: "atk", value: 10 }],
  affixes: [],
  talent: null,
  equippedBy: null,
  ...over,
});

describe("bảng chỉ số tu sĩ", () => {
  it("các nguồn cộng lại đúng bằng chỉ số cuối, với mọi tu sĩ", () => {
    const gear = [item("a", { affixes: [{ stat: "hpPct", value: 12 }] })];
    for (const c of GAME_DATA.characters) {
      const s = characterSheet(player, c.id, gear, GAME_DATA);
      expect(s.sources.reduce((sum, x) => sum + x.power, 0)).toBe(s.power);
      for (const k of SHEET_STATS)
        expect(
          s.sources.reduce((sum, x) => sum + x.values[k], 0),
          `${c.id} ${k}`,
        ).toBeCloseTo(s.values[k], 5);
    }
  });

  it("linh căn có dòng riêng: cùng hệ thêm đúng 10% công, bị khắc thì trừ", () => {
    const atk = (id: string, elements: ElementId[]) => {
      const characters = player.characters.map((c) => ({
        ...c,
        techniques: [],
        spiritRoot: { elements, rerollsLeft: 0 },
      }));
      const s = characterSheet({ ...player, characters }, id, [item("a")], GAME_DATA);
      return { all: s.values.atk, root: s.sources.find((x) => x.source === "root")!.values.atk };
    };
    const plain = atk("kiem-tu", ["moc"]);
    expect(plain.root).toBe(0);
    expect(atk("kiem-tu", ["kim"]).all / plain.all).toBeCloseTo(1.1, 2);
    expect(atk("kiem-tu", ["hoa"]).all / plain.all).toBeCloseTo(0.95, 2);
    expect(atk("kiem-tu", ["hoa"]).root).toBeLessThan(0);
  });

  it("tính cả thiên phú: Thể tu nhiều sinh lực hơn 15%, Tâm ma trừ sát thương", () => {
    const kiem = characterSheet(player, "kiem-tu", [], GAME_DATA).values;
    const the = characterSheet(player, "the-tu", [], GAME_DATA).values;
    // Bậc Linh +10% rồi tới thiên phú +15%.
    // Mỗi bước làm tròn riêng nên lệch được 1.
    expect(Math.abs(the.hp - kiem.hp * 1.1 * 1.15)).toBeLessThanOrEqual(1);
    expect(kiem.might).toBe(-20);
  });

  it("chọn món tốt nhất mỗi nhóm, không lấy đồ tu sĩ khác đang mặc", () => {
    const boots = (id: string, v: number) =>
      item(id, { templateId: "thao-hai", slot: "feet", main: [{ stat: "spd", value: v }] });
    const items = [
      item("cu", { equippedBy: "kiem-tu" }),
      item("tot", { main: [{ stat: "atk", value: 20 }] }),
      item("nguoi-khac", { main: [{ stat: "atk", value: 99 }], equippedBy: "the-tu" }),
      boots("cham", 2),
      boots("nhanh", 5),
    ];
    const picks = bestUpgrades(player, "kiem-tu", items, GAME_DATA);
    expect(picks.map((i) => i.id)).toEqual(["tot", "nhanh"]);
    const worn = picks.reduce((w, i) => gearWith(w, i), [items[0]!]);
    expect(worn.map((i) => i.id)).toEqual(["tot", "nhanh"]);
    expect(
      bestUpgrades(
        player,
        "kiem-tu",
        worn.map((i) => ({ ...i, equippedBy: "kiem-tu" })),
        GAME_DATA,
      ),
    ).toEqual([]);
  });

  it("mặc xong các món gợi ý thì không còn món nào tốt hơn", () => {
    const rng = Rng.fromSeed("mac-nhanh");
    const bag: SheetItem[] = Array.from({ length: 80 }, (_, i) => ({
      ...generateItem(rng, { quality: "linh", itemLevel: 40 }),
      id: String(i),
      enhanceLevel: 0,
      equippedBy: null,
    }));
    const picks = new Set(bestUpgrades(player, "kiem-tu", bag, GAME_DATA).map((i) => i.id));
    expect(picks.size).toBeGreaterThan(5);
    const after = bag.map((i) => (picks.has(i.id) ? { ...i, equippedBy: "kiem-tu" } : i));
    expect(bestUpgrades(player, "kiem-tu", after, GAME_DATA)).toEqual([]);
  });
});
