import {
  computeStats,
  FX_MANIFEST,
  GAME_DATA,
  maxLevelOf,
  TECHNIQUE_GRADES,
  TECHNIQUES,
} from "@tt/shared";
import { describe, expect, it } from "vitest";
import { World } from "../src/game/sim/world.ts";

const DT = GAME_DATA.runRules.fixedStep;
const arts = GAME_DATA.activeSkills.filter((s) => s.technique);

/** Trận chỉ có một thần thông ở cấp tối đa, một vòng yêu thú rất trâu quanh tu sĩ. */
function arena(skill: string) {
  const def = GAME_DATA.activeSkills.find((s) => s.id === skill);
  if (!def) throw new Error(skill);
  const w = new World({
    seed: skill,
    zoneId: "thanh-van-son",
    characterId: "kiem-tu",
    viewW: 390,
    viewH: 720,
    stats: computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA),
  });
  w.skills = { ...w.skills, actives: [{ id: skill, level: maxLevelOf(def) }], passives: [] };
  w.refreshStats();
  const type = w.monsterTypes[0];
  if (!type) throw new Error("thiếu yêu thú");
  const crowd = Array.from({ length: 24 }, (_, k) =>
    w.addMonster(type, w.px + Math.cos(k) * 70, w.py + Math.sin(k) * 70, 1e6),
  );
  return { w, crowd };
}

const run = (w: World, sec: number, each?: () => void) => {
  for (let k = 0; k < sec / DT; k++) {
    w.step(DT, 0, 0);
    w.hp = w.maxHp;
    each?.();
  }
};

describe("thần thông của công pháp Công kích", () => {
  it.each(arts.map((s) => s.id))("%s đánh trúng yêu thú", (id) => {
    const { w } = arena(id);
    let hits = 0;
    const hit = w.hitMonster.bind(w);
    w.hitMonster = (...a) => {
      hits++;
      return hit(...a);
    };
    run(w, 6);
    expect(hits).toBeGreaterThan(0);
  });

  it("hiệu ứng nào chiêu dùng cũng có trong FX_MANIFEST", () => {
    const keys = new Set(FX_MANIFEST.map((f) => f.key));
    for (const s of GAME_DATA.activeSkills)
      for (const k of [s.fx, s.body, s.hit, s.cast])
        if (k) expect(keys.has(k), `${s.id}/${k}`).toBe(true);
  });

  it("đủ bốn mức mạnh ở mọi hệ", () => {
    for (const g of TECHNIQUE_GRADES)
      expect(new Set(TECHNIQUES.filter((t) => t.grade === g.id).map((t) => t.element)).size).toBe(
        5,
      );
  });

  it("chiêu làm chậm và thiêu đốt có tác dụng lên yêu thú", () => {
    const slowing = arts.find((s) => s.rider?.kind === "slow");
    const burning = arts.find((s) => s.rider?.kind === "burn");
    if (!slowing || !burning) throw new Error("thiếu chiêu mẫu");
    const a = arena(slowing.id);
    let slowed = false;
    run(a.w, 6, () => (slowed ||= a.crowd.some((i) => a.w.isSlowed(i))));
    expect(slowed).toBe(true);
    const b = arena(burning.id);
    let burned = false;
    run(b.w, 6, () => (burned ||= b.crowd.some((i) => (b.w.mburnSec[i] ?? 0) > 0)));
    expect(burned).toBe(true);
  });
});
