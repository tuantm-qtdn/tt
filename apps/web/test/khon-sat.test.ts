import { readFileSync } from "node:fs";
import { computeStats, FX_MANIFEST, GAME_DATA } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { LINGER_TICK_SEC } from "../src/game/sim/arsenal.ts";
import { World } from "../src/game/sim/world.ts";

const DT = GAME_DATA.runRules.fixedStep;

describe("Khốn Sát Trận", () => {
  it("đánh mỗi nửa giây suốt lúc trận còn trên đất, không đánh ngoài vòng", () => {
    const w = new World({
      seed: "khon-sat",
      zoneId: "thanh-van-son",
      characterId: "kiem-tu",
      viewW: 390,
      viewH: 720,
      stats: computeStats({ realmLevel: 0, buffs: [], techniques: [] }, GAME_DATA),
    });
    w.skills = { ...w.skills, actives: [{ id: "khon-sat-tran", level: 1 }], passives: [] };
    w.refreshStats();
    const type = w.monsterTypes[0];
    if (!type) throw new Error("thiếu yêu thú");
    const near = w.addMonster(type, w.px + 30, w.py, 1e6);
    const far = w.addMonster(type, w.px + 110, w.py, 1e6);
    const hits: number[] = [];
    let hp = w.mhp[near] ?? 0;
    const farHp = w.mhp[far];
    for (let k = 0; k * DT < 3.8; k++) {
      for (const [i, d] of [
        [near, 30],
        [far, 110],
      ] as const) {
        w.mx[i] = w.px + d;
        w.my[i] = w.py;
      }
      w.step(DT, 0, 0);
      const now = w.mhp[near] ?? 0;
      if (now < hp) hits.push(k * DT);
      hp = now;
    }
    expect(hits.length).toBeGreaterThanOrEqual(6);
    hits.slice(1).forEach((t, i) => {
      expect(t - (hits[i] ?? 0)).toBeCloseTo(LINGER_TICK_SEC, 1);
    });
    expect(w.mhp[far]).toBe(farHp);
  });

  it("nhịp trong hình trùng nhịp sát thương", () => {
    for (const f of FX_MANIFEST.filter((x) => x.beat)) {
      const json = JSON.parse(
        readFileSync(new URL(`../public/fx/${f.key}.json`, import.meta.url), "utf8"),
      ) as { meta: { pixelfx: { fps: number; frames: number; loop: boolean } } };
      const { fps, frames, loop } = json.meta.pixelfx;
      expect(loop).toBe(true);
      expect((frames / fps / LINGER_TICK_SEC) % 1).toBe(0);
    }
  });
});
