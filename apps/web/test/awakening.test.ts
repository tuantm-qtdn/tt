import {
  computeStats,
  type ElementId,
  FX_MANIFEST,
  GAME_DATA,
  makeCatalog,
  ROOT_AWAKENING as R,
  rootSource,
  validateRunResult,
} from "@tt/shared";
import { describe, expect, it } from "vitest";
import { World } from "../src/game/sim/world.ts";

const DT = GAME_DATA.runRules.fixedStep;
const ALL: ElementId[] = ["kim", "moc", "thuy", "hoa", "tho"];

/** Tu sĩ đứng giữa vòng yêu thú, chỉ chạy lớp linh căn. */
function arena(spiritRoot: ElementId[], hp = 1e6) {
  const stats = computeStats({ realmLevel: 0, buffs: [], spiritRoot }, GAME_DATA);
  const w = new World({
    seed: "linh-can",
    zoneId: "thanh-van-son",
    characterId: "kiem-tu",
    viewW: 390,
    viewH: 720,
    stats,
  });
  w.skills = { ...w.skills, actives: [], passives: [] };
  w.refreshStats();
  const type = w.monsterTypes[0]!;
  for (let k = 0; k < 24; k++)
    w.addMonster(type, w.px + Math.cos(k) * 50, w.py + Math.sin(k) * 50, hp);
  w.step(DT, 0, 0);
  return w;
}
const at = (w: World, sec: number) => {
  w.clock = sec;
  w.awakening.update(DT);
};
const first = (w: World) => w.malive.indexOf(1);

describe("linh căn thức tỉnh trong trận", () => {
  it("phút 5 thức tỉnh, phút 10 đại thành, có báo trên màn hình", () => {
    const w = arena(["kim"]);
    at(w, 299);
    expect(w.awakening.stage).toBe(0);
    at(w, 300);
    expect(w.awakening.stage).toBe(1);
    expect(w.notice).toBe("Kim linh căn thức tỉnh!");
    at(w, 599);
    expect(w.awakening.stage).toBe(1);
    at(w, 600);
    expect(w.awakening.stage).toBe(2);
  });

  it("không có linh căn thì không có gì xảy ra", () => {
    const w = arena([]);
    at(w, 700);
    expect(w.awakening.stage).toBe(0);
    expect(w.notice).toBeNull();
  });

  it("Kim: chí mạng bắn kiếm khí, tối đa hai lần mỗi giây, đại thành bắn ba luồng", () => {
    const w = arena(["kim"]);
    at(w, 300);
    const i = first(w);
    w.awakening.onHit(i, 1, false);
    w.awakening.update(DT);
    expect(w.awakening.beams.count).toBe(0);
    w.awakening.onHit(i, 1, true);
    w.awakening.update(DT);
    expect(w.awakening.beams.count).toBe(1);
    expect(w.damageBySkill.get(rootSource("kim"))).toBeGreaterThan(0);
    w.awakening.onHit(i, 1, true);
    w.awakening.update(DT);
    expect(w.awakening.beams.count).toBe(1);
    at(w, 600);
    w.awakening.update(R.kim.everySec);
    w.awakening.beams.drain(() => {});
    w.awakening.onHit(i, 1, true);
    w.awakening.update(DT);
    expect(w.awakening.beams.count).toBe(R.kim.beams);
  });

  it("Mộc: Ngũ linh căn hồi bằng một phần năm Thiên linh căn", () => {
    const healed = (root: ElementId[]) => {
      const w = arena(root);
      at(w, 300);
      w.hp = w.maxHp / 2;
      w.kills += R.moc.kills;
      w.awakening.update(DT);
      return w.hp / w.maxHp - 0.5;
    };
    expect(healed(["moc"])).toBeCloseTo(0.04);
    expect(healed(ALL)).toBeCloseTo(0.008);
  });

  it("Mộc đại thành: nguy kịch được cứu một lần mỗi phút", () => {
    const w = arena(["moc"]);
    at(w, 300);
    at(w, 600);
    w.hp = w.maxHp * 0.1;
    w.awakening.update(DT);
    expect(w.hp / w.maxHp).toBeCloseTo(0.35);
    w.hp = w.maxHp * 0.1;
    w.awakening.update(DT);
    expect(w.hp / w.maxHp).toBeCloseTo(0.1);
  });

  it("Thủy: chỉ chậm yêu thú ở gần, boss chậm một nửa", () => {
    const w = arena(["thuy"]);
    expect(w.awakening.monsterSpeed(10, false)).toBe(1);
    at(w, 300);
    expect(w.awakening.monsterSpeed(10, false)).toBeCloseTo(0.75);
    expect(w.awakening.monsterSpeed(10, true)).toBeCloseTo(0.875);
    expect(w.awakening.monsterSpeed(R.thuy.radius + 1, false)).toBe(1);
  });

  it("Hỏa: đòn đánh gây cháy; đại thành thì chết cháy nổ lan sang con bên cạnh", () => {
    const w = arena(["hoa"]);
    at(w, 300);
    const i = first(w);
    w.awakening.onHit(i, 100, false);
    expect(w.burnOf(i)).toBeCloseTo(10);
    at(w, 600);
    w.killMonster(i);
    w.awakening.update(0.2);
    expect(w.damageBySkill.get(rootSource("hoa"))).toBeGreaterThan(0);
    expect([...w.malive].filter((a, k) => a && w.burnOf(k) > 0).length).toBeGreaterThan(0);
  });

  it("Thổ: khiên đỡ trước sinh lực; đại thành thì vỡ khiên đẩy lùi và gây sát thương", () => {
    const w = arena(["tho"]);
    at(w, 300);
    expect(w.awakening.shieldRatio).toBeCloseTo(0.12);
    at(w, 600);
    const shield = w.awakening.shieldRatio * w.maxHp;
    expect(w.awakening.absorb(shield + 5)).toBeCloseTo(5);
    const i = first(w);
    const before = Math.hypot(w.mx[i]! - w.px, w.my[i]! - w.py);
    w.awakening.update(DT);
    expect(Math.hypot(w.mx[i]! - w.px, w.my[i]! - w.py)).toBeGreaterThan(before + 30);
    expect(w.damageBySkill.get(rootSource("tho"))).toBeGreaterThan(0);
  });

  it("server nhận sát thương ghi cho linh căn, hiệu ứng có trong FX_MANIFEST", () => {
    const w = arena(["tho"]);
    w.damageBySkill.set(rootSource("tho"), 5);
    w.retreat();
    const check = validateRunResult(
      w.toResult(),
      { zoneId: "thanh-van-son", characterId: "kiem-tu", rules: undefined },
      makeCatalog(GAME_DATA),
    );
    expect(check.ok || check.issues).toBe(true);
    const keys = new Set(FX_MANIFEST.map((f) => f.key));
    for (const k of ["holy-pillar", "healing-bloom", "frost-nova", "small-explosion"])
      expect(keys.has(k), k).toBe(true);
    for (const k of ["shield-block", "ground-slam", "kiem-khi"]) expect(keys.has(k), k).toBe(true);
  });
});
