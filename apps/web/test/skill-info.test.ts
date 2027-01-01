import { computeStats, GAME_DATA, maxLevelOf } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { levelSpan, skillEffect } from "../src/game/skill-info.ts";
import { World } from "../src/game/sim/world.ts";

const world = (realmLevel = 0) =>
  new World({
    seed: "the",
    zoneId: "thanh-van-son",
    characterId: "kiem-tu",
    viewW: 400,
    viewH: 800,
    stats: computeStats({ realmLevel, buffs: [] }, GAME_DATA),
  });
const w = world();
const text = (id: string, level: number, compare = true) =>
  skillEffect(w, id, level, compare).lines.map((l) =>
    [l.label, ...(l.from === null ? [] : [l.from, "→"]), l.to].join(" "),
  );

describe("tác dụng trên thẻ lên cấp", () => {
  it("mọi thần thông, bị động ở mọi cấp đều nói được tăng gì", () => {
    for (const s of [...GAME_DATA.activeSkills, ...GAME_DATA.passiveSkills])
      for (let lv = 1; lv <= maxLevelOf(s); lv++) {
        const e = skillEffect(w, s.id, lv, true);
        expect(e.lines.length, `${s.id} cấp ${lv}`).toBeGreaterThan(0);
        for (const l of e.lines) {
          expect(l.to, `${s.id} cấp ${lv}`).not.toMatch(/NaN|undefined|Infinity/);
          expect(l.from, `${s.id} cấp ${lv}`).not.toBe(l.to);
        }
      }
  });

  it("chiêu pháp bảo ghi đủ trị số cấp 1 và cấp tối đa", () => {
    const skill = GAME_DATA.activeSkills.find((s) => s.id === "ngu-loi-an")!;
    const rows = levelSpan(skill);
    expect(rows.map((r) => r.label)).toEqual([
      "Sát thương",
      "Hồi chiêu",
      "Số lần giáng",
      "Phạm vi",
    ]);
    expect(rows[0]?.from).toBe("135% Công");
    expect(rows[2]?.from).toBe("1");
  });

  it("nhận mới ghi trị số chính, nâng cấp chỉ ghi thứ thay đổi", () => {
    expect(text("chuong-tam-loi", 1)).toEqual([
      "Sát thương 180% Công",
      "Số lần giáng 2",
      "Hồi chiêu 2,5 giây",
    ]);
    expect(text("chuong-tam-loi", 2)).toEqual(["Số lần giáng 2 → 3"]);
    expect(text("khon-sat-tran", 1)).toContain("Kéo dài 3 giây");
  });

  it("bị động ghi tổng trước và sau, cấp không tăng thì nói rõ", () => {
    expect(text("ngo-tinh", 1)).toEqual(["Linh khí nhận +8%"]);
    expect(text("ngo-tinh", 2)).toEqual(["Linh khí nhận +8% → +16%"]);
    expect(text("ngung-than", 2)).toEqual(["Thời gian chờ −4% → −8%"]);
    expect(text("phan-anh", 1)).toEqual(["Số lượng +1"]);
    expect(text("phan-anh", 3)).toEqual(["Số lượng vẫn +1, cấp 5 lên +2"]);
  });

  it("trị số khớp với cái trận thật sự dùng", () => {
    const strong = world(20);
    strong.skills = { ...strong.skills, passives: [{ id: "kim-than", level: 3 }] };
    const before = world(20).mods.armor;
    strong.refreshStats();
    const shown = skillEffect(strong, "kim-than", 3, false).lines[0]?.to;
    const real = Math.round((strong.mods.armor - before) * 10) / 10;
    expect(shown).toBe(`+${real.toLocaleString("vi-VN")}`);
  });

  it("mô tả bị động không còn chỗ trống, và ngưỡng cơ duyên đúng luật", () => {
    for (const p of GAME_DATA.passiveSkills) expect(p.desc, p.id).not.toMatch(/\+%?\.|%\./);
    expect(GAME_DATA.passiveSkills.find((p) => p.stat === "luck")?.desc).toContain(
      `Đủ ${GAME_DATA.runRules.extraChoiceLuck} cơ duyên`,
    );
  });
});
