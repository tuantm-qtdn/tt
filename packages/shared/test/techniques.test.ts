import { describe, expect, it } from "vitest";
import {
  ACTIVE_SKILLS,
  canLearnTechnique,
  checkGameData,
  checkTechniqueSlots,
  computeStats,
  gainTechniqueMastery,
  Rng,
  rollLevelUpChoices,
  techniqueMasteryFor,
  techniqueMasteryGain,
  techniqueStage,
  GAME_DATA,
  levelUpCandidates,
  makeCatalog,
  TECHNIQUE_KINDS,
  TECHNIQUE_RULES,
  techniqueEffects,
  techniqueLayerCost,
  techniqueMultiplier,
  TECHNIQUES,
  ELEMENTS,
} from "../src/index.ts";

describe("dữ liệu công pháp", () => {
  it("ít nhất 25 công pháp, đủ 5 loại × 5 hệ, dữ liệu hợp lệ", () => {
    expect(TECHNIQUES.length).toBeGreaterThanOrEqual(25);
    for (const k of TECHNIQUE_KINDS)
      for (const e of ELEMENTS)
        expect(
          TECHNIQUES.some((t) => t.kind === k.id && t.element === e.id),
          `${k.id}/${e.id}`,
        ).toBe(true);
    expect(checkGameData(GAME_DATA)).toEqual([]);
  });

  it("thần thông riêng của công pháp không ra trong bảng lên cấp nếu chưa mở", () => {
    const cat = makeCatalog(GAME_DATA);
    const base = {
      actives: [],
      passives: [],
      banished: [],
      rerollsLeft: 0,
      banishesLeft: 0,
      luck: 0,
    };
    const ids = levelUpCandidates(base, cat).map((c) => c.id);
    for (const s of ACTIVE_SKILLS.filter((x) => x.technique)) expect(ids).not.toContain(s.id);
    const opened = levelUpCandidates({ ...base, unlocked: ["canh-kim-kiem-khi"] }, cat).map(
      (c) => c.id,
    );
    expect(opened).toContain("canh-kim-kiem-khi");
    expect(opened).not.toContain("huyen-bang-cham");
  });
});

describe("học và lên tầng", () => {
  it("phẩm càng cao càng đòi cảnh giới cao", () => {
    expect(canLearnTechnique(0, "pham")).toBe(true);
    expect(canLearnTechnique(3, "linh")).toBe(false);
    expect(canLearnTechnique(4, "linh")).toBe(true);
    expect(canLearnTechnique(16, "thien")).toBe(false);
    expect(canLearnTechnique(17, "thien")).toBe(true);
  });

  it("thành thục đủ thì lên tầng, giữ điểm thừa, tầng 9 thì dừng", () => {
    const t = { layer: 1, mastery: 0, quality: "pham" as const };
    expect(techniqueMasteryGain(900, true)).toBe(200);
    expect(gainTechniqueMastery(t, 199)).toMatchObject({ layer: 1, mastery: 199 });
    expect(gainTechniqueMastery(t, 510)).toMatchObject({ layer: 3, mastery: 10 });
    expect(gainTechniqueMastery(t, 1e9)).toMatchObject({ layer: 9, mastery: 0 });
    expect(techniqueMasteryFor(1, "huyen")).toBe(300);
  });

  it("Ngộ đạo chỉ bù phần thành thục còn thiếu", () => {
    expect(techniqueLayerCost(1, "pham")).toBe(20);
    expect(techniqueLayerCost(1, "pham", 145)).toBe(6);
    expect(techniqueLayerCost(8, "pham")).toBeGreaterThan(techniqueLayerCost(7, "pham"));
  });

  it("bốn mốc thành thục ở tầng 1, 4, 7, 9", () => {
    expect([1, 3, 4, 6, 7, 8, 9].map((l) => techniqueStage(l).rank)).toEqual([1, 1, 2, 2, 3, 3, 4]);
    expect(techniqueStage(9).name).toBe("Viên mãn");
  });

  it("mỗi tầng +12%, cùng hệ linh căn +20%", () => {
    expect(techniqueMultiplier(1, "pham", false)).toBe(1);
    expect(techniqueMultiplier(9, "pham", false)).toBeCloseTo(1.96);
    expect(techniqueMultiplier(1, "pham", true)).toBeCloseTo(1.2);
    expect(() => techniqueMultiplier(10, "pham", false)).toThrow();
  });

  it("không lắp quá số ô mỗi loại", () => {
    const k = (kind: "cong-kich" | "tam-phap", id: string) => ({ kind, techniqueId: id });
    expect(
      checkTechniqueSlots([k("cong-kich", "a"), k("cong-kich", "b"), k("cong-kich", "c")]),
    ).toBeNull();
    expect(
      checkTechniqueSlots([
        k("cong-kich", "a"),
        k("cong-kich", "b"),
        k("cong-kich", "c"),
        k("cong-kich", "d"),
      ]),
    ).not.toBeNull();
    expect(checkTechniqueSlots([k("tam-phap", "a"), k("tam-phap", "b")])).not.toBeNull();
    expect(checkTechniqueSlots([k("tam-phap", "a"), k("tam-phap", "a")])).not.toBeNull();
    expect(TECHNIQUE_RULES.slots["bi-thuat"]).toBe(2);
  });
});

describe("hiệu ứng công pháp", () => {
  it("công pháp cùng hệ linh căn mạnh hơn 20%", () => {
    const eq = [{ techniqueId: "hau-tho-quyet", quality: "pham" as const, layer: 1 }];
    const other = techniqueEffects(eq, ["kim"], GAME_DATA);
    const same = techniqueEffects(eq, ["tho", "kim"], GAME_DATA);
    expect(other.stats.hp).toBe(20);
    expect(same.stats.hp).toBe(24);
    expect(same.expPct).toBeCloseTo(other.expPct * 1.2);
  });

  it("vào computeStats: tâm pháp tăng tu vi, hộ thể tăng máu, công kích tăng sát thương cùng hệ", () => {
    const plain = computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA);
    const s = computeStats(
      {
        realmLevel: 0,
        buffs: [],
        spiritRoot: ["hoa"],
        techniques: [
          { techniqueId: "ly-hoa-chan-kinh", quality: "linh", layer: 3 },
          { techniqueId: "huyen-vu-chan-than", quality: "pham", layer: 1 },
          { techniqueId: "phan-thien-hoa-dien", quality: "pham", layer: 1 },
        ],
      },
      GAME_DATA,
    );
    expect(s.expPct).toBeCloseTo(5 * 1.3 * 1.24 * 1.2, 1);
    expect(s.maxHp).toBe(plain.maxHp + 20);
    expect(s.elementDamage.hoa).toBeCloseTo(9.6);
    expect(s.poolSkills).toEqual([]);
    expect(s.startSkills).toEqual([{ id: "liet-diem-phan-thien", level: 1 }]);
    expect(plain).toMatchObject({ expPct: 0, elementDamage: {}, poolSkills: [], secrets: [] });
  });

  it("công kích đứng đầu là chủ tu, còn lại là phụ tu; bí thuật thành bị động có sẵn", () => {
    const s = computeStats(
      {
        realmLevel: 20,
        buffs: [],
        spiritRoot: ["kim"],
        techniques: [
          { techniqueId: "canh-kim-quyet", quality: "pham", layer: 1 },
          { techniqueId: "kim-phong-kiem-quyet", quality: "pham", layer: 7 },
          { techniqueId: "phan-thien-hoa-dien", quality: "thien", layer: 9 },
          { techniqueId: "ly-hoa-kiem-tam", quality: "pham", layer: 5 },
          { techniqueId: "khoi-moc-hoi-xuan", quality: "than", layer: 9 },
        ],
      },
      GAME_DATA,
    );
    expect(s.startSkills).toEqual([{ id: "canh-kim-kiem-khi", level: 3 }]);
    expect(s.poolSkills).toEqual(["liet-diem-phan-thien"]);
    expect(s.favoredElement).toBe("kim");
    expect(s.secrets).toContainEqual({ kind: "passive", passive: "kiem-tam", level: 3 });
    expect(s.secrets).toContainEqual({ kind: "revive", hpPct: 100 });
  });

  it("bỏ qua mã công pháp không còn trong dữ liệu", () => {
    const eq = [{ techniqueId: "da-bo", quality: "pham" as const, layer: 1 }];
    expect(techniqueEffects(eq, ["kim"], GAME_DATA)).toEqual(techniqueEffects([], [], GAME_DATA));
  });

  it("lên cấp gặp thần thông phụ tu và cùng hệ tâm pháp nhiều hơn", () => {
    const cat = makeCatalog(GAME_DATA);
    const base = {
      actives: [{ id: "ngu-kiem", level: 1 }],
      passives: [],
      banished: [],
      rerollsLeft: 0,
      banishesLeft: 0,
      luck: 0,
      unlocked: ["liet-diem-phan-thien"],
    };
    const count = (favoredElement: "thuy" | null, id: string) => {
      const rng = Rng.fromSeed("trong-so");
      let n = 0;
      for (let i = 0; i < 2000; i++)
        if (rollLevelUpChoices(rng, { ...base, favoredElement }, cat).some((c) => c.id === id)) n++;
      return n;
    };
    expect(count("thuy", "thuy-tien")).toBeGreaterThan(count(null, "thuy-tien") * 1.5);
    expect(count(null, "liet-diem-phan-thien")).toBeGreaterThan(count(null, "thuy-tien") * 1.5);
  });
});
