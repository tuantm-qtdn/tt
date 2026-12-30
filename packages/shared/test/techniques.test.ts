import { describe, expect, it } from "vitest";
import {
  ACTIVE_SKILLS,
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
  ATTACK_ULTIMATES,
  FX_MANIFEST,
  PASSIVE_ULTIMATES,
  TECHNIQUE_BREAKS,
  techniqueBreakCheck,
  TechniqueProc,
  techniqueTitle,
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

  it("thần thông bẩm sinh chỉ ra cho tu sĩ đang mang nó", () => {
    const cat = makeCatalog(GAME_DATA);
    const base = { passives: [], banished: [], rerollsLeft: 0, banishesLeft: 0, luck: 0 };
    const offered = (actives: { id: string; level: number }[]) =>
      levelUpCandidates({ ...base, actives }, cat).filter((c) => c.id === "hon-nguyen-chau");
    expect(offered([{ id: "ngu-kiem", level: 1 }])).toEqual([]);
    expect(offered([{ id: "hon-nguyen-chau", level: 1 }])).toEqual([
      { kind: "active", id: "hon-nguyen-chau", level: 2 },
    ]);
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
  it("thành thục đủ thì lên tầng, giữ điểm thừa, tầng 9 thì dừng ở thanh đầy", () => {
    const t = { layer: 1, mastery: 0, quality: "pham" as const };
    expect(techniqueMasteryGain(900, true)).toBe(200);
    expect(gainTechniqueMastery(t, 399)).toMatchObject({ layer: 1, mastery: 399 });
    expect(gainTechniqueMastery(t, 1010)).toMatchObject({ layer: 3, mastery: 10 });
    expect(gainTechniqueMastery(t, 1e9)).toMatchObject({
      layer: 9,
      mastery: techniqueMasteryFor(9, "pham"),
    });
    expect(techniqueMasteryFor(1, "huyen")).toBe(600);
  });

  it("Ngộ đạo chỉ bù phần thành thục còn thiếu", () => {
    expect(techniqueLayerCost(1, "pham")).toBe(40);
    expect(techniqueLayerCost(1, "pham", 290)).toBe(11);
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

describe("đột phá sau tầng 9", () => {
  const t = { layer: 9, mastery: 0, quality: "linh" as const, rank: 0 };
  const rich = { realmLevel: 80, insight: 1e6, stones: 1e9 };

  it("lần sau khó hơn lần trước ở mọi điều kiện", () => {
    for (let i = 1; i < TECHNIQUE_BREAKS.length; i++)
      for (const k of ["masteryMult", "realmLevel", "insight", "stones"] as const)
        expect(TECHNIQUE_BREAKS[i]![k], k).toBeGreaterThan(TECHNIQUE_BREAKS[i - 1]![k]);
    expect(techniqueMasteryFor(9, "pham")).toBeGreaterThan(techniqueMasteryFor(8, "pham"));
  });

  it("thiếu một điều kiện là chưa đột phá được", () => {
    const need = techniqueMasteryFor(9, "linh", 0);
    const full = { ...t, mastery: need };
    expect(techniqueBreakCheck(full, rich).ok).toBe(true);
    expect(techniqueBreakCheck({ ...t, mastery: need - 1 }, rich).ok).toBe(false);
    expect(techniqueBreakCheck(full, { ...rich, realmLevel: 26 }).ok).toBe(false);
    expect(techniqueBreakCheck(full, { ...rich, insight: 199 }).ok).toBe(false);
    expect(techniqueBreakCheck(full, { ...rich, stones: 9_999 }).ok).toBe(false);
    expect(techniqueBreakCheck({ ...full, layer: 8 }, rich).next).toBeNull();
    expect(techniqueBreakCheck({ ...full, rank: 3 }, rich).next).toBeNull();
    expect(gainTechniqueMastery({ ...t, rank: 3 }, 500).mastery).toBe(0);
  });

  it("tầng giữ ở 9, danh hiệu đổi", () => {
    expect([0, 1, 2, 3].map((rank) => techniqueTitle({ layer: 9, rank }))).toEqual([
      "Viên mãn",
      "Viên mãn · Nhập Vi",
      "Viên mãn · Hóa Cảnh",
      "Viên mãn · Thông Thần",
    ]);
  });

  it("nhánh đổi chiêu của quyển, tuyệt kỹ chỉ có ở Thông Thần", () => {
    const at = (id: string, rank: number, path: "a" | "b") =>
      techniqueEffects([{ techniqueId: id, quality: "pham", layer: 9, rank, path }], [], GAME_DATA);
    const wide = at("phan-thien-hoa-dien", 1, "a").skillBoosts[0];
    expect(wide).toMatchObject({ id: "liet-diem-phan-thien", areaPct: 15, damagePct: 0 });
    expect(at("phan-thien-hoa-dien", 2, "b").skillBoosts[0]).toMatchObject({ bossPct: 35 });
    expect(at("phan-thien-hoa-dien", 0, "a").skillBoosts).toEqual([]);
    expect(at("huyen-vu-chan-than", 1, "a").stats.hpPct).toBe(5);
    expect(at("phan-thien-hoa-dien", 2, "a").procs).toHaveLength(0);
    expect(at("phan-thien-hoa-dien", 3, "a").procs).toHaveLength(1);
    const homing = GAME_DATA.techniques.find(
      (x) => GAME_DATA.activeSkills.find((s) => s.id === x.skill)?.kind === "homing",
    )!;
    expect(at(homing.id, 2, "a").skillBoosts[0]).toMatchObject({ areaPct: 0, amount: 2 });
    const keys = new Set(FX_MANIFEST.map((f) => f.key));
    for (const u of [...Object.values(ATTACK_ULTIMATES), ...Object.values(PASSIVE_ULTIMATES)]) {
      expect(keys.has(u.proc.fx), u.name).toBe(true);
      expect(TechniqueProc.safeParse(u.proc).success, u.name).toBe(true);
    }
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
        realmLevel: 33,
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
