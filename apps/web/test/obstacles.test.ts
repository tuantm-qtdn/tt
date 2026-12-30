import { GAME_DATA } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { Item } from "../src/game/sim/encounters.ts";
import { Obstacles } from "../src/game/sim/obstacles.ts";
import { World } from "../src/game/sim/world.ts";
import { spriteSolid } from "../src/game/sprite-manifest.ts";

const DT = GAME_DATA.runRules.fixedStep;
const ZONE = "thanh-van-son";
const start = { seed: "cay", zoneId: ZONE, characterId: "kiem-tu", viewW: 400, viewH: 800 };

const solids = (o: Obstacles, x: number, y: number, r: number) =>
  o.within(x - r, y - r, r * 2, r * 2).flatMap((p) => {
    const s = spriteSolid(p.key);
    return s ? [{ x: p.x, y: p.y + s.dy, r: s.radius, key: p.key }] : [];
  });

/** Khoảng hở nhỏ nhất tới các vật cản quanh đó; âm là đang lấn vào. */
const gap = (o: Obstacles, x: number, y: number, r: number) =>
  Math.min(Infinity, ...solids(o, x, y, 200).map((s) => Math.hypot(x - s.x, y - s.y) - s.r - r));

describe("vật cản", () => {
  it("đi thẳng vào từng cây và trụ từ tám hướng đều không xuyên qua", () => {
    const w = new World(start);
    const list = solids(w.obstacles, 0, 0, 700);
    let closest = Infinity;
    expect(new Set(list.map((s) => s.key)).size).toBe(6);
    let blocked = 0;
    for (const s of list) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const x = s.x + Math.cos(a) * (s.r + 40);
        const y = s.y + Math.sin(a) * (s.r + 40);
        if (gap(w.obstacles, x, y, w.playerRadius) < 0) continue;
        w.px = x;
        w.py = y;
        for (let n = 0; n < 30; n++) {
          w.hp = w.maxHp;
          w.step(DT, -Math.cos(a), -Math.sin(a));
          closest = Math.min(closest, gap(w.obstacles, w.px, w.py, w.playerRadius));
        }
        blocked++;
      }
    }
    expect(closest).toBeGreaterThan(-0.01);
    expect(blocked).toBeGreaterThan(100);
  });

  it("đi lệch tâm thì trượt quanh cây chứ không dính lại", () => {
    const w = new World(start);
    const tree = solids(w.obstacles, 0, 0, 1200).find(
      (s) => gap(w.obstacles, s.x - 60, s.y + 8, 12) > 0 && gap(w.obstacles, s.x + 60, s.y, 12) > 0,
    );
    if (!tree) throw new Error("không có cây đứng riêng");
    w.px = tree.x - 60;
    w.py = tree.y + 8;
    for (let n = 0; n < 180; n++) {
      w.hp = w.maxHp;
      w.step(DT, 1, 0);
    }
    expect(w.px).toBeGreaterThan(tree.x + tree.r);
  });

  it("yêu thú thường cũng không đứng trong vật cản", () => {
    const w = new World(start);
    for (let n = 0; n < 60 * 60; n++) {
      w.hp = w.maxHp;
      w.step(DT, Math.cos(n / 300), Math.sin(n / 300));
    }
    expect(w.alive).toBeGreaterThan(10);
    let inside = 0;
    for (let i = 0; i < w.capacity; i++) {
      if (w.malive[i] && gap(w.obstacles, w.mx[i] ?? 0, w.my[i] ?? 0, w.monsterRadius(i)) < -1)
        inside++;
    }
    // Con to có thể kẹt giữa hai cây sát nhau, nhưng phải là số rất ít.
    expect(inside).toBeLessThanOrEqual(w.alive * 0.05);
  });

  it("tinh anh chết giữa cây thì rương vẫn nằm ở chỗ nhặt được", () => {
    const w = new World(start);
    const tree = solids(w.obstacles, 0, 0, 1200)[0];
    const elite = GAME_DATA.monsters.find((m) => m.tier === "elite");
    if (!tree || !elite) throw new Error("thiếu dữ liệu");
    w.killMonster(w.addMonster(elite, tree.x, tree.y));
    const k = w.encounters.itype.indexOf(Item.Chest);
    const x = w.encounters.ix[k] ?? 0;
    const y = w.encounters.iy[k] ?? 0;
    expect(gap(w.obstacles, x, y, w.playerRadius)).toBeGreaterThan(-0.01);
  });

  it("chỗ xuất phát không bị chắn", () => {
    const o = new Obstacles(ZONE);
    expect(gap(o, 0, 0, GAME_DATA.runRules.player.radius)).toBeGreaterThan(0);
  });
});
