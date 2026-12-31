import { describe, expect, it } from "vitest";
import { ASPECTS, combatElement, ELEMENTS, GAME_DATA } from "../src/data/index.ts";
import { TECHNIQUES_BY_ZONE } from "../src/data/technique-zones.ts";
import { characterCombatElement, characterElement } from "../src/engine/characters.ts";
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
  it("Cửu Vĩ Thiên Hồ luôn chỉ một con, dù có Phân Ảnh", () => {
    const fox = GAME_DATA.activeSkills.find((x) => x.id === "cuu-vi-thien-ho")!;
    const mods = runModifiers(state([{ id: "phan-anh", level: 8 }]), cat);
    expect(mods.amount).toBe(3);
    expect(effectiveSkillStats(fox, 1, mods).amount).toBe(1);
  });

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

  it("Kiếm tu: mỗi 10 cấp trong trận +1 phi kiếm, chỉ cho chiêu bản mệnh", () => {
    const m = runModifiers(state([]), cat);
    const own = cat.actives.get(kiemTu.startSkill)!;
    expect(effectiveSkillStats(own, 1, m, kiemTu, 9).amount).toBe(3);
    expect(effectiveSkillStats(own, 1, m, kiemTu, 20).amount).toBe(5);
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

  it("Quang và Ám khắc lẫn nhau, không liên quan ngũ hành; Hỗn Độn mạnh hơn cả, không bị khắc", () => {
    expect(elementMatchup("quang", "am")).toBe("clash");
    expect(elementMatchup("am", "quang")).toBe("clash");
    expect(elementMultiplier("quang", "am")).toBe(1.4);
    expect(elementMultiplier("am", "kim")).toBe(1.15);
    for (const e of [...ELEMENTS, ...ASPECTS])
      expect(elementMultiplier("hon-don", e.id), e.id).toBe(1.35);
    expect(elementMultiplier("hoa", "am")).toBe(1);
    const all = [...ELEMENTS, ...ASPECTS].map((e) => e.id);
    for (const a of ASPECTS)
      for (const e of all) {
        if (elementMatchup(a.id, e) === "clash") continue;
        expect(elementMatchup(a.id, e), `${a.id} ${e}`).toBe("neutral");
        expect(elementMatchup(e, a.id), `${e} ${a.id}`).toBe("neutral");
      }
  });

  it("năm giới mang hệ mới, boss cùng hệ với giới, và có công pháp khắc rơi trước đó", () => {
    const aspects = GAME_DATA.zones.flatMap((z) => (z.aspect ? [[z.id, z.aspect]] : []));
    expect(Object.fromEntries(aspects)).toEqual({
      "cuu-u-minh-phu": "am",
      "hu-khong-loan-luu": "am",
      "thien-quang-dien": "quang",
      "thien-kiep-dai": "quang",
      "hon-don-hai": "hon-don",
    });
    for (const z of GAME_DATA.zones) {
      const boss = GAME_DATA.monsters.find((m) => m.id === z.boss.id);
      expect(boss?.aspect, z.name).toBe(z.aspect);
      if (!z.aspect || z.aspect === "hon-don") continue;
      const earlier = GAME_DATA.zones.filter((x) => x.tier < z.tier).map((x) => x.id);
      const books = earlier.flatMap((id) => TECHNIQUES_BY_ZONE[id] ?? []);
      expect(
        GAME_DATA.techniques.some(
          (t) =>
            t.aspect && elementMatchup(t.aspect, z.aspect!) === "clash" && books.includes(t.id),
        ),
        z.name,
      ).toBe(true);
    }
  });

  it("Phật tu là Quang, Ma tu là Ám, hệ gốc giữ nguyên", () => {
    const of = (id: string) => GAME_DATA.characters.find((c) => c.id === id)!;
    expect(characterCombatElement(of("phat-tu"))).toBe("quang");
    expect(characterElement(of("phat-tu"))).toBe("kim");
    expect(characterCombatElement(of("ma-tu"))).toBe("am");
    expect(characterElement(of("ma-tu"))).toBe("thuy");
  });

  it("người mới (Kiếm tu, Hỏa pháp tu) luôn có một người không bị giới khắc", () => {
    const start = GAME_DATA.characters.filter((c) => c.unlock.kind === "default");
    for (const z of GAME_DATA.zones)
      expect(
        start.some(
          (c) => elementMatchup(characterCombatElement(c), combatElement(z)) !== "countered",
        ),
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
