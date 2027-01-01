import { describe, expect, it } from "vitest";
import { checkGameData, GAME_DATA, type GameData } from "../src/data/index.ts";
import { QUALITIES } from "../src/data/qualities.ts";

// Dữ liệu chỉ là JSON thuần nên sao chép kiểu này là đủ (shared không có kiểu của DOM hay Node).
const clone = (): GameData => JSON.parse(JSON.stringify(GAME_DATA)) as GameData;

describe("dữ liệu trận", () => {
  it("qua Zod schema và kiểm tra tham chiếu", () => {
    expect(checkGameData(GAME_DATA)).toEqual([]);
  });

  it("có ít nhất 12 thần thông công kích và 12 bị động, mỗi cái 8 cấp", () => {
    const normal = GAME_DATA.activeSkills.filter((s) => !s.evolved);
    expect(normal.length).toBeGreaterThanOrEqual(12);
    for (const s of normal) expect(s.upgrades).toHaveLength(GAME_DATA.runRules.maxSkillLevel - 1);
    expect(GAME_DATA.passiveSkills.length).toBeGreaterThanOrEqual(12);
    for (const p of GAME_DATA.passiveSkills)
      expect(p.values).toHaveLength(GAME_DATA.runRules.maxSkillLevel);
  });

  it("mỗi thần thông thường có đúng một công thức dung hợp, bị động nào cũng dùng được", () => {
    const basic = GAME_DATA.activeSkills.filter(
      (s) => !s.evolved && !s.technique && !s.innate && !s.artifact,
    );
    const ids = (list: readonly { id: string }[]) => list.map((x) => x.id).sort();
    expect(GAME_DATA.fusions.map((f) => f.skill).sort()).toEqual(ids(basic));
    const passives = new Set(GAME_DATA.fusions.map((f) => f.passive));
    expect([...passives].sort()).toEqual(ids(GAME_DATA.passiveSkills));
    const evolved = GAME_DATA.activeSkills.filter((s) => s.evolved);
    expect(GAME_DATA.fusions.map((f) => f.result).sort()).toEqual(ids(evolved));
  });

  it("mỗi tu sĩ có một chiêu bản mệnh riêng, không ai trùng ai", () => {
    const own = GAME_DATA.characters.map((c) => c.startSkill).sort();
    const innate = GAME_DATA.activeSkills.filter((s) => s.innate).map((s) => s.id);
    expect(own).toEqual(innate.sort());
    expect(new Set(own).size).toBe(own.length);
  });

  it("mỗi pháp bảo có một chiêu riêng, không món nào trùng món nào", () => {
    const worn = GAME_DATA.gearTemplates.flatMap((g) => g.skill ?? []).sort();
    const relics = GAME_DATA.activeSkills.filter((s) => s.artifact).map((s) => s.id);
    expect(worn).toEqual(relics.sort());
  });

  it("có giới Thanh Vân Sơn 15 phút và tu sĩ Kiếm tu dùng Thất Tinh Kiếm Trận", () => {
    const zone = GAME_DATA.zones.find((z) => z.id === "thanh-van-son");
    expect(zone?.durationSec).toBe(900);
    expect(zone?.elites.map((e) => e.atSec)).toEqual(expect.arrayContaining([300, 600]));
    expect(GAME_DATA.characters.find((c) => c.id === "kiem-tu")?.startSkill).toBe(
      "that-tinh-kiem-tran",
    );
  });

  it("tỉ lệ rơi gốc của 7 phẩm chất cộng lại bằng 100%", () => {
    const total = QUALITIES.reduce((s, q) => s + q.baseDropRate, 0);
    expect(total).toBeCloseTo(1, 10);
  });

  describe("bắt được dữ liệu sai", () => {
    it("bị động chỉ có 7 cấp", () => {
      const d = clone();
      d.passiveSkills[0]!.values.pop();
      expect(checkGameData(d).join("\n")).toMatch(/values/);
    });

    it("dung hợp trỏ tới thần thông không có", () => {
      const d = clone();
      d.fusions[0]!.passive = "khong-co";
      expect(checkGameData(d)).toContain('fusion van-kiem: không có bị động "khong-co"');
    });

    it("đợt sinh yêu thú bị hở", () => {
      const d = clone();
      d.zones[0]!.waves[1]!.fromSec = 70;
      expect(checkGameData(d).some((e) => e.includes("bắt đầu ở 70s"))).toBe(true);
    });

    it("tinh anh lẫn vào đợt yêu thú thường", () => {
      const d = clone();
      d.zones[0]!.waves[0]!.monsters.push({ id: "lang-vuong", weight: 1 });
      expect(checkGameData(d).some((e) => e.includes("chỉ được dùng yêu thú thường"))).toBe(true);
    });

    it("pha boss không giảm dần theo máu", () => {
      const d = clone();
      d.bosses[0]!.phases[2]!.hpBelow = 0.9;
      expect(checkGameData(d)).toContain("boss thanh-van-lao-thu: hpBelow các pha phải giảm dần");
    });

    it("tinh anh không có thuộc tính", () => {
      const d = clone();
      d.zones[0]!.elites[0]!.traits = [];
      expect(checkGameData(d).join("\n")).toMatch(/traits/);
    });

    it("id trùng", () => {
      const d = clone();
      d.monsters.push({ ...d.monsters[0]! });
      expect(checkGameData(d)).toContain('monsters: id trùng "moc-yeu"');
    });
  });
});
