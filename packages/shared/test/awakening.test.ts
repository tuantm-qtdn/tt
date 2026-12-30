import { describe, expect, it } from "vitest";
import {
  awakeningText,
  ELEMENTS,
  GAME_DATA,
  makeCatalog,
  Rng,
  rollLevelUpChoices,
  rootShare,
  rootSource,
  rootSourceElement,
  type RunSkillState,
} from "../src/index.ts";

const ALL = ELEMENTS.map((e) => e.id);

describe("linh căn thức tỉnh", () => {
  it("sức mạnh chia đều, tổng luôn là 100%", () => {
    for (let n = 1; n <= 5; n++) expect(rootShare(ALL.slice(0, n)) * n).toBeCloseTo(1);
    expect(rootShare([])).toBe(0);
  });

  it("Ngũ linh căn: kiếm khí 80% công, diệt yêu thú hồi 0,8% máu", () => {
    expect(awakeningText("kim", 1)[0]).toContain("400% công");
    expect(awakeningText("kim", 1 / 5)[0]).toContain(" 80% công");
    expect(awakeningText("moc", 1 / 5)[0]).toContain("0,8% máu");
  });

  it("mã nguồn sát thương đọc ngược lại được hệ", () => {
    for (const e of ALL) expect(rootSourceElement(rootSource(e))).toBe(e);
    expect(rootSourceElement("ngu-kiem")).toBeUndefined();
  });

  it("lên cấp dễ ra thần thông hợp linh căn", () => {
    const cat = makeCatalog(GAME_DATA);
    const hoa = (spiritRoot: RunSkillState["spiritRoot"]) => {
      const rng = Rng.fromSeed("hop");
      const state: RunSkillState = {
        actives: [],
        passives: [],
        banished: [],
        rerollsLeft: 0,
        banishesLeft: 0,
        luck: 0,
        ...(spiritRoot ? { spiritRoot } : {}),
      };
      let n = 0;
      for (let k = 0; k < 2000; k++)
        for (const c of rollLevelUpChoices(rng, state, cat))
          if (c.kind === "active" && cat.actives.get(c.id)?.element === "hoa") n++;
      return n;
    };
    expect(hoa(["hoa"])).toBeGreaterThan(hoa(undefined) * 1.2);
  });
});
