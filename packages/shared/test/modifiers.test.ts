import { describe, expect, it } from "vitest";
import { GAME_DATA } from "../src/data/index.ts";
import { characterElement } from "../src/engine/characters.ts";
import { Rng } from "../src/engine/rng.ts";
import {
  effectiveSkillStats,
  elementMatchup,
  elementMultiplier,
  hitDamage,
  makeCatalog,
  runModifiers,
  type RunSkillState,
} from "../src/engine/run/index.ts";

const cat = makeCatalog(GAME_DATA);
const kiemTu = GAME_DATA.characters.find((c) => c.id === "kiem-tu")!;
const nguKiem = cat.actives.get("ngu-kiem")!;
const state = (passives: RunSkillState["passives"]): RunSkillState => ({
  actives: [{ id: "ngu-kiem", level: 1 }],
  passives,
  banished: [],
  rerollsLeft: 0,
  banishesLeft: 0,
  luck: 0,
});

describe("runModifiers, effectiveSkillStats", () => {
  it("cộng giá trị bị động theo cấp", () => {
    const m = runModifiers(
      state([
        { id: "kiem-tam", level: 3 },
        { id: "phan-anh", level: 2 },
      ]),
      cat,
    );
    expect(m.might).toBe(30);
    expect(m.amount).toBe(1);
  });

  it("bị động tác động vào sát thương, số đạn, diện tích; hồi chiêu giảm tối đa 60%", () => {
    const m = runModifiers(
      state([
        { id: "kiem-tam", level: 8 },
        { id: "ngung-than", level: 8 },
      ]),
      cat,
    );
    const s = effectiveSkillStats(nguKiem, 1, { ...m, cooldown: 500 });
    expect(s.damage).toBeCloseTo(1.8);
    expect(s.cooldown).toBeCloseTo(1.2 * 0.4);
  });

  it("Kiếm tu: mỗi 10 cấp trong trận +1 phi kiếm, chỉ cho Ngự Kiếm Thuật", () => {
    const m = runModifiers(state([]), cat);
    expect(effectiveSkillStats(nguKiem, 1, m, kiemTu, 9).amount).toBe(1);
    expect(effectiveSkillStats(nguKiem, 1, m, kiemTu, 20).amount).toBe(3);
    expect(effectiveSkillStats(cat.actives.get("hoa-cau")!, 1, m, kiemTu, 20).amount).toBe(1);
  });
});

describe("hitDamage", () => {
  it("ngũ hành: khắc ×1.25, bị khắc ×0.8", () => {
    expect(elementMultiplier("kim", "moc")).toBe(1.25);
    expect(elementMultiplier("moc", "kim")).toBe(0.8);
    expect(elementMultiplier("kim", "thuy")).toBe(1);
  });

  it("hệ tu sĩ theo thần thông khởi đầu, đủ cả năm hệ", () => {
    expect(characterElement(kiemTu)).toBe("kim");
    expect(elementMatchup("kim", "moc")).toBe("counters");
    expect(elementMatchup("kim", "hoa")).toBe("countered");
    expect(new Set(GAME_DATA.characters.map((c) => characterElement(c))).size).toBe(5);
  });

  it("người mới (Kiếm tu, Hỏa pháp tu) luôn có một người không bị giới khắc", () => {
    const start = GAME_DATA.characters.filter((c) => c.unlock.kind === "default");
    for (const z of GAME_DATA.zones)
      expect(
        start.some((c) => elementMatchup(characterElement(c), z.element) !== "countered"),
        z.name,
      ).toBe(true);
  });

  it("đúng công thức mục 1.9, bạo kích nhân bạo thương", () => {
    const base = {
      atk: 10,
      coefficient: 2,
      monsterDef: 100,
      skillElement: "kim",
      monsterElement: "moc",
    } as const;
    expect(hitDamage(Rng.fromSeed(1), { ...base, crit: 0, critDmg: 150 })).toEqual({
      damage: 12.5,
      crit: false,
    });
    expect(hitDamage(Rng.fromSeed(1), { ...base, crit: 100, critDmg: 150 })).toEqual({
      damage: 18.75,
      crit: true,
    });
  });
});
