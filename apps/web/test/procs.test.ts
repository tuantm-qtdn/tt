import { computeStats, FX_MANIFEST, GAME_DATA, type PlayerRunStats } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { World } from "../src/game/sim/world.ts";

const DT = GAME_DATA.runRules.fixedStep;
const books = GAME_DATA.techniques.filter((t) => t.proc);

/** Tu sĩ không có thần thông nào, đứng giữa vòng yêu thú rất trâu. */
function arena(id: string) {
  const base: PlayerRunStats = computeStats(
    {
      realmLevel: 0,
      buffs: [],
      techniques: [{ techniqueId: id, quality: "pham", layer: 1 }],
    },
    GAME_DATA,
  );
  const w = new World({
    seed: id,
    zoneId: "thanh-van-son",
    characterId: "kiem-tu",
    viewW: 390,
    viewH: 720,
    stats: base,
  });
  w.skills = { ...w.skills, actives: [], passives: [] };
  w.refreshStats();
  const type = w.monsterTypes[0];
  if (!type) throw new Error("thiếu yêu thú");
  for (let k = 0; k < 24; k++)
    w.addMonster(type, w.px + Math.cos(k) * 60, w.py + Math.sin(k) * 60, 1e6);
  return w;
}

/** Tạo đúng điều kiện của quyển rồi cho chạy vài bước. */
function trigger(w: World, id: string): void {
  const when = books.find((t) => t.id === id)?.proc?.when;
  if (!when) throw new Error(id);
  if (when.on === "low") w.hp = w.maxHp * when.below * 0.5;
  if (when.on === "kills") w.kills += when.count;
  if (when.on === "levelUp") w.procs.onLevelUp();
  if (when.on === "hurt") w.procs.onHurt();
  const steps = when.on === "every" || when.on === "move" ? Math.ceil(when.sec / DT) + 2 : 2;
  for (let k = 0; k < steps; k++) {
    w.pendingLevelUps = 0;
    w.procs.update(DT, when.on === "move" ? 1 : 0, 0);
  }
}

describe("công pháp tự kích hoạt", () => {
  it("hiệu ứng có trong FX_MANIFEST", () => {
    const keys = new Set(FX_MANIFEST.map((f) => f.key));
    for (const t of books)
      for (const k of [t.proc?.fx, t.proc?.fxEnd])
        if (k) expect(keys.has(k), `${t.id}/${k}`).toBe(true);
  });

  it.each(books.map((t) => [t.id]))("%s kích hoạt đúng lúc và phát hiệu ứng", (id) => {
    const w = arena(id);
    w.step(DT, 0, 0);
    w.fx.drain(() => {});
    w.selfFx.drain(() => {});
    trigger(w, id);
    expect(w.fx.count + w.selfFx.count).toBeGreaterThan(0);
  });

  it("đòn quanh người gây sát thương và ghi dưới tên quyển", () => {
    const w = arena("diet-the-thien-hoa");
    w.step(DT, 0, 0);
    trigger(w, "diet-the-thien-hoa");
    expect(w.damageBySkill.get("diet-the-thien-hoa")).toBeGreaterThan(0);
  });

  it("khiên đỡ sát thương trước sinh lực rồi mới cạn", () => {
    const w = arena("kim-chung-trao");
    trigger(w, "kim-chung-trao");
    const shield = w.procs.shieldRatio * w.maxHp;
    expect(shield).toBeGreaterThan(0);
    expect(w.procs.absorb(shield / 2)).toBe(0);
    expect(w.procs.absorb(shield)).toBeCloseTo(shield / 2);
    expect(w.procs.absorb(5)).toBe(5);
  });

  it("dưới ngưỡng máu chỉ cứu một lần mỗi lượt hồi", () => {
    const w = arena("bach-thao-hoi-xuan");
    trigger(w, "bach-thao-hoi-xuan");
    const healed = w.hp;
    expect(healed).toBeGreaterThan(w.maxHp * 0.3);
    w.hp = w.maxHp * 0.1;
    w.procs.update(DT, 0, 0);
    expect(w.hp).toBeCloseTo(w.maxHp * 0.1);
  });
});
