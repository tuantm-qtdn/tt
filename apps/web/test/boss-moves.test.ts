import {
  BOSS_MOVES,
  type BossMoveId,
  computeStats,
  FX_MANIFEST,
  GAME_DATA,
  modeRules,
  TOWER,
  towerFloorNo,
  ZONE_LADDER,
} from "@tt/shared";
import { describe, expect, it } from "vitest";
import { bossFxKeys } from "../src/game/boss-fx.ts";
import { World } from "../src/game/sim/world.ts";

const DT = GAME_DATA.runRules.fixedStep;
const bare = computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA);

/** Trận đang đánh boss: tu sĩ không có thần thông nào để boss chỉ mất máu khi test cho phép. */
function fight(zoneId: string, hp = 1e12): World {
  const w = new World({
    seed: `boss-${zoneId}`,
    zoneId,
    characterId: "the-tu",
    viewW: 400,
    viewH: 800,
    stats: { ...bare, maxHp: hp },
  });
  w.skills = { ...w.skills, actives: [], passives: [] };
  w.refreshStats();
  w.steps = Math.round(w.zone.durationSec / DT);
  w.step(DT, 0, 0);
  expect(w.encounters.bossIndex).toBeGreaterThanOrEqual(0);
  return w;
}
const run = (w: World, sec: number, each?: () => void) => {
  for (let k = 0; k < sec / DT && !w.ended; k++) {
    w.pendingLevelUps = 0;
    // Chỉ xét boss: dọn bầy yêu thú để test chạy nhanh.
    if (k % 60 === 0) w.killWithin(Infinity, true);
    w.step(DT, Math.cos(w.t), Math.sin(w.t));
    each?.();
  }
};
const setBoss = (w: World, ratio: number) => {
  w.mhp[w.encounters.bossIndex] = w.encounters.bossMaxHp * ratio;
};
const bossRatio = (w: World) => (w.mhp[w.encounters.bossIndex] ?? 0) / w.encounters.bossMaxHp;

describe("đòn riêng của boss", () => {
  it.each(ZONE_LADDER.map((z) => [z.name, z.id] as const))(
    "%s: hiệu ứng đòn boss đều có thật và có đòn nện theo hệ",
    (_, zoneId) => {
      const keys = bossFxKeys(fight(zoneId));
      const real = new Set(FX_MANIFEST.map((f) => f.key));
      expect(keys.some((k) => k.startsWith("boss-dap-"))).toBe(true);
      expect(keys.filter((k) => !real.has(k))).toEqual([]);
    },
  );

  it("20 boss có 40 đòn khác nhau, đủ tên và cách né", () => {
    const used = GAME_DATA.bosses.flatMap((b) => [b.special.move, b.special.ultimate]);
    expect(GAME_DATA.bosses).toHaveLength(ZONE_LADDER.length);
    expect(new Set(used).size).toBe(40);
    expect([...used].sort()).toEqual(Object.keys(BOSS_MOVES).sort());
  });

  it.each(ZONE_LADDER.map((z) => [z.name, z.id] as const))(
    "%s: pha 1 chưa dùng, pha 2 dùng đòn riêng, pha 3 dùng tuyệt chiêu",
    (_, zoneId) => {
      const w = fight(zoneId);
      const { special, moves } = w.encounters;
      const cast: BossMoveId[] = [];
      const real = moves.cast.bind(moves);
      moves.cast = (id, d) => {
        cast.push(id);
        return real(id, d);
      };
      run(w, 8, () => setBoss(w, 1));
      expect(cast).toEqual([]);
      run(w, 14, () => setBoss(w, 0.5));
      expect(cast[0]).toBe(special?.move);
      cast.length = 0;
      let used = 0;
      run(w, 40, () => {
        setBoss(w, 0.25);
        used = Math.max(used, moves.shapes.filter((s) => s.on).length);
      });
      if (special?.ultimate === "quy-hoi") expect(cast).toContain("long-xuong");
      else if (special?.ultimate === "muon-chieu") expect(new Set(cast).size).toBeGreaterThan(1);
      else expect(cast).toContain(special?.ultimate);
      expect(used).toBeLessThan(moves.shapes.length);
    },
    20_000,
  );

  it.each(Object.keys(BOSS_MOVES) as BossMoveId[])(
    "%s: có báo trước rồi mới gây sát thương",
    (id) => {
      const w = fight("hon-don-hai", 1e6);
      w.killWithin(Infinity, true);
      const { moves } = w.encounters;
      moves.cast(id, 1000);
      for (const s of moves.shapes)
        if (s.on && (s.burst > 0 || s.touch > 0)) expect(s.warn).toBeGreaterThanOrEqual(0.8);
      // Người chơi đứng yên: trong 0,75 giây đầu không vùng nào được nổ.
      for (let k = 0; k < 0.75 / DT; k++) {
        moves.update(DT);
        expect(moves.shapes.some((s) => s.on && s.fired && s.touch + s.burst > 0)).toBe(false);
      }
    },
  );

  it("boss chết thì mọi đòn, mầm cây và phân thân tan theo", () => {
    const w = fight("hu-khong-loan-luu");
    const { moves } = w.encounters;
    moves.cast("phan-than", 10);
    moves.cast("mam-cay", 10);
    moves.cast("loi-cau", 10);
    expect(moves.fakes.size).toBe(2);
    expect(moves.sprouts.size).toBe(3);
    const fake = [...moves.fakes][0] ?? -1;
    w.killMonster(fake);
    expect(w.bossKilled).toBe(false);
    expect(w.encounters.bossIndex).toBeGreaterThanOrEqual(0);
    const kills = w.kills;
    w.killMonster(w.encounters.bossIndex);
    expect(w.bossKilled).toBe(true);
    expect(w.kills).toBe(kills);
    expect(moves.fakes.size + moves.sprouts.size).toBe(0);
    expect(moves.shapes.some((s) => s.on)).toBe(false);
  });

  it("Cửu U Cốt Long chỉ đứng dậy một lần", () => {
    const w = fight("cuu-u-minh-phu");
    w.killMonster(w.encounters.bossIndex);
    expect(w.bossKilled).toBe(false);
    expect(bossRatio(w)).toBeCloseTo(0.15);
    w.killMonster(w.encounters.bossIndex);
    expect(w.bossKilled).toBe(true);
  });

  it("Niết Bàn: không phá trứng thì hồi 20%, phá kịp thì không hồi", () => {
    const heal = fight("phan-thien-co-tran");
    setBoss(heal, 0.3);
    heal.encounters.moves.cast("niet-ban", 10);
    run(heal, 6.5);
    expect(bossRatio(heal)).toBeCloseTo(0.5, 2);
    const broken = fight("phan-thien-co-tran");
    setBoss(broken, 0.3);
    broken.encounters.moves.cast("niet-ban", 10);
    run(broken, 1);
    setBoss(broken, 0.27);
    run(broken, 6);
    expect(bossRatio(broken)).toBeCloseTo(0.27, 2);
  });

  it("mầm cây và huyết giới hồi tổng cộng không quá 15% máu", () => {
    const w = fight("huyet-hai");
    setBoss(w, 0.3);
    for (let k = 0; k < 12; k++) {
      w.encounters.moves.cast("mam-cay", 1);
      w.encounters.moves.cast("vong-mau", 1);
      run(w, 6, () => {
        w.px = w.mx[w.encounters.bossIndex] ?? 0;
        w.py = w.my[w.encounters.bossIndex] ?? 0;
      });
    }
    expect(bossRatio(w)).toBeGreaterThan(0.4);
    expect(bossRatio(w)).toBeLessThan(0.451);
  });

  it("boss lặn thì không mất máu và trồi lên đúng chỗ báo trước", () => {
    const w = fight("thai-hu-me-lam");
    const { moves } = w.encounters;
    moves.cast("lan-suong", 10);
    expect(moves.hidden).toBe(true);
    const s = moves.shapes.find((x) => x.on);
    for (let k = 0; k < 2.1 / DT && moves.hidden; k++) moves.update(DT);
    expect(moves.hidden).toBe(false);
    expect(w.mx[w.encounters.bossIndex]).toBeCloseTo(s?.x ?? NaN, 3);
  });

  it("boss tháp cũng dùng đòn riêng, sát thương theo hệ số của tầng", () => {
    const w = new World({
      seed: "thap",
      zoneId: "van-doc-trach",
      characterId: "the-tu",
      viewW: 400,
      viewH: 800,
      stats: { ...bare, maxHp: 1e12 },
      rules: modeRules("leo-thap"),
    });
    w.jumpToFloor(
      towerFloorNo(
        ZONE_LADDER.findIndex((z) => z.id === "van-doc-trach"),
        TOWER.bossFloor,
      ),
    );
    run(w, 1);
    expect(w.encounters.special?.move).toBe("phun-doc");
    const full = GAME_DATA.bosses.find((b) => b.id === "doc-long")?.special.damage ?? 0;
    expect(w.encounters.specialDamage).toBeCloseTo(
      full * TOWER.boss.damageMult * TOWER.upperStages.damageMult,
    );
  });
});

describe("boss nhiều hệ", () => {
  it("hết một thanh máu thì đổi hệ, hồi máu không quay về hệ cũ", () => {
    const w = fight("hon-don-hai");
    const enc = w.encounters;
    expect(enc.bossElement).toBe("quang");
    setBoss(w, 0.6);
    w.step(DT, 0, 0);
    expect(enc.bossElement).toBe("am");
    expect(w.elementOf(enc.bossIndex)).toBe("am");
    setBoss(w, 0.9);
    w.step(DT, 0, 0);
    expect(enc.bossElement).toBe("am");
    setBoss(w, 0.2);
    w.step(DT, 0, 0);
    expect(enc.bossElement).toBe("hon-don");
  });
});
