import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { computeStats, GAME_DATA, OUTFITS, outfitWith, TRAILS, WINGS } from "@tt/shared";
import { describe, expect, it } from "vitest";
import {
  dresses,
  lookSheet,
  OUTFIT_ART,
  phantomTexture,
  trailTexture,
  wingTexture,
} from "../src/game/outfit-art.ts";
import { World } from "../src/game/sim/world.ts";

const DT = GAME_DATA.runRules.fixedStep;
const SPRITES = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "sprites");

/** Tu sĩ không có thần thông, đứng giữa yêu thú rất trâu. */
function arena(characterId: string, legendary: string) {
  const w = new World({
    seed: legendary,
    zoneId: "thanh-van-son",
    characterId,
    viewW: 390,
    viewH: 720,
    stats: computeStats({ characterId, realmLevel: 0, buffs: [], legendary }, GAME_DATA),
  });
  w.skills = { ...w.skills, actives: [], passives: [] };
  w.refreshStats();
  const type = w.monsterTypes[0]!;
  for (let k = 0; k < 24; k++)
    w.addMonster(type, w.px + Math.cos(k) * 70, w.py + Math.sin(k) * 70, 1e6);
  return w;
}

const setOf = (weaponId: string) => outfitWith(weaponId)!;

describe("vũ khí truyền thuyết trong trận", () => {
  it.each(OUTFITS.map((o) => [o.weapon.name, o] as const))(
    "%s tự phát mỗi 8 giây, có đòn thì gây sát thương",
    (_, o) => {
      const w = arena(o.characterId, o.weapon.id);
      for (; w.t < 7.9;) {
        w.hp = w.maxHp;
        w.step(DT, 0, 0);
      }
      expect(w.procs.fired[0]).toBe(0);
      expect(w.damageBySkill.get(o.weapon.id)).toBeUndefined();
      for (; w.t < 14;) {
        w.hp = w.maxHp;
        w.step(DT, 0, 0);
      }
      expect(w.procs.fired[0]).toBe(1);
      const hits = o.weapon.proc.acts.some((a) => "damage" in a && a.damage > 0);
      if (hits) expect(w.damageBySkill.get(o.weapon.id)).toBeGreaterThan(0);
      expect(w.fx.count + w.selfFx.count).toBeGreaterThan(0);
    },
  );

  const spread = (w: World) => {
    const xs = [...w.malive.keys()].filter((i) => w.malive[i]);
    return xs.reduce((s, i) => s + Math.hypot(w.mx[i]! - w.px, w.my[i]! - w.py), 0) / xs.length;
  };

  it("Cửu Hoàn Tích Trượng đẩy yêu thú ra xa", () => {
    const o = setOf("cuu-hoan-tich-truong");
    const w = arena(o.characterId, o.weapon.id);
    w.step(DT, 0, 0);
    const before = spread(w);
    w.procs.update(8, 0, 0);
    expect(spread(w)).toBeGreaterThan(before + 40);
  });

  it("Huyền Vũ Thuẫn dựng khiên, Càn Khôn Đỉnh hồi máu, hai cây trợ lực tăng sát thương", () => {
    const fire = (weaponId: string) => {
      const w = arena(setOf(weaponId).characterId, weaponId);
      w.step(DT, 0, 0);
      w.hp = w.maxHp / 2;
      w.procs.update(8, 0, 0);
      return w;
    };
    expect(fire("huyen-vu-thuan").procs.shieldRatio).toBeGreaterThan(0.1);
    const dinh = fire("can-khon-dinh");
    expect(dinh.hp).toBeGreaterThan(dinh.maxHp / 2);
    expect(dinh.procs.might).toBeGreaterThan(0);
    const dich = fire("khieu-nguyet-dich");
    expect(dich.procs.might).toBeGreaterThan(0);
    expect(dich.procs.speed).toBeGreaterThan(1);
  });

  it("Hà Đồ Bàn hút yêu thú vào giữa vùng", () => {
    const o = setOf("ha-do-ban");
    const w = arena(o.characterId, o.weapon.id);
    w.step(DT, 0, 0);
    /** Khoảng cách trung bình tới tâm của cả bầy. */
    const width = () => {
      const alive = [...w.malive.keys()].filter((i) => w.malive[i]);
      const mean = (v: Float32Array) => alive.reduce((t, i) => t + v[i]!, 0) / alive.length;
      const [cx, cy] = [mean(w.mx), mean(w.my)];
      return mean(w.mx.map((x, i) => Math.hypot(x - cx, w.my[i]! - cy)));
    };
    const before = width();
    // Chỉ chạy lớp công pháp để yêu thú không tự đi.
    for (let k = 0; k * DT < 10; k++) w.procs.update(DT, 0, 0);
    expect(width()).toBeLessThan(before);
  });
});

describe("hình ngoại trang", () => {
  it("bộ nào cũng có đủ dải động tác và pháp tướng", () => {
    for (const o of OUTFITS) {
      expect(OUTFIT_ART[o.id], o.id).toBeDefined();
      const files = [
        ...dresses(o.characterId).map((l) => lookSheet(o.characterId, l)),
        ...o.phantoms.map((p) => phantomTexture(p.id)),
      ];
      for (const f of files) expect(existsSync(join(SPRITES, `${f}.webp`)), f).toBe(true);
    }
  });

  it("cánh và vệt chân nào cũng có hình", () => {
    const files = [
      ...WINGS.map((w) => wingTexture(w.id)),
      ...TRAILS.map((t) => trailTexture(t.id)),
    ];
    for (const f of files) expect(existsSync(join(SPRITES, `${f}.webp`)), f).toBe(true);
  });
});
