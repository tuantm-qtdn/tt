import {
  GAME_DATA,
  computeStats,
  levelUpCandidates,
  makeCatalog,
  spawnBudget,
  validateRunResult,
} from "@tt/shared";
import { describe, expect, it } from "vitest";
import { GEM_CAPACITY, World } from "../src/game/sim/world.ts";

const START = {
  seed: "test",
  zoneId: "thanh-van-son",
  characterId: "kiem-tu",
  viewW: 400,
  viewH: 800,
};
const DT = GAME_DATA.runRules.fixedStep;

/** Chạy trận bằng input đi vòng tròn và một "vũ khí" giả diệt mọi thứ trong 56 px. */
function play(world: World, seconds: number, onStep?: (w: World) => void) {
  const steps = Math.round(seconds / DT);
  for (let s = 0; s < steps; s++) {
    const a = s / 600;
    world.step(DT, Math.cos(a), Math.sin(a));
    if (s % 6 === 0) world.killWithin(56);
    world.hp = world.maxHp; // giữ sống để chạy đủ 15 phút
    onStep?.(world);
  }
}

const fingerprint = (w: World) => [
  w.t,
  w.px,
  w.py,
  w.kills,
  w.level,
  w.xp,
  w.alive,
  w.gems,
  w.mx[0],
  w.my[5],
];

describe("World", () => {
  it("cùng seed, cùng input thì ra đúng cùng trạng thái", () => {
    const a = new World(START);
    const b = new World(START);
    play(a, 120);
    play(b, 120);
    expect(fingerprint(a)).toEqual(fingerprint(b));
    const c = new World({ ...START, seed: "khac" });
    play(c, 120);
    expect(fingerprint(c)).not.toEqual(fingerprint(a));
  });

  it("chạy đủ 15 phút: sinh đúng trần, không vượt 400 con, không lỗi số, kết quả qua validateRunResult", () => {
    const w = new World(START);
    let maxAlive = 0;
    let maxGems = 0;
    play(w, 900, (x) => {
      if (x.aliveNormal > maxAlive) maxAlive = x.aliveNormal;
      if (x.gems > maxGems) maxGems = x.gems;
    });
    expect(w.timeUp).toBe(true);
    expect(w.spawned).toBe(spawnBudget(w.zone, w.t));
    expect(maxAlive).toBeLessThanOrEqual(GAME_DATA.runRules.maxAliveMonsters);
    expect(maxGems).toBeLessThanOrEqual(GEM_CAPACITY);
    expect(w.kills).toBeGreaterThan(1000);
    expect(w.level).toBeGreaterThan(10);
    for (let i = 0; i < w.capacity; i++) {
      if (w.malive[i]) expect(Number.isFinite(w.mx[i]) && Number.isFinite(w.my[i])).toBe(true);
    }
    const r = validateRunResult(
      {
        status: "retreat",
        survivedSec: w.t,
        kills: w.kills,
        elitesKilled: 0,
        bossKilled: false,
        chestsOpened: 0,
        level: w.level,
        finalSkills: [{ id: "ngu-kiem", level: 1 }],
        damageBySkill: {},
      },
      { zoneId: START.zoneId, characterId: START.characterId },
      makeCatalog(GAME_DATA),
    );
    expect(r).toMatchObject({ ok: true });
  }, 60_000);

  it("đủ 400 con thì cộng máu thay vì sinh thêm", () => {
    const w = new World(START);
    for (let s = 0; s < 60 * 400; s++) {
      w.step(DT, 0, 0);
      w.hp = w.maxHp;
    }
    expect(w.aliveNormal).toBe(GAME_DATA.runRules.maxAliveMonsters);
    expect(w.overflowed).toBeGreaterThan(0);
  }, 60_000);

  it("yêu thú chạm vào thì mất máu, hết máu thì chết và dừng mô phỏng", () => {
    const w = new World(START);
    w.fillTo(50);
    let steps = 0;
    while (!w.dead && steps < 60 * 120) {
      w.step(DT, 0, 0);
      steps++;
    }
    expect(w.dead).toBe(true);
    const t = w.t;
    w.step(DT, 1, 0);
    expect(w.t).toBe(t);
  });

  it("nhặt linh khí thì lên cấp theo đường cong của shared", () => {
    const w = new World(START);
    w.fillTo(30);
    w.killWithin(10_000);
    w.magnetizeAll();
    const dropped = w.gems;
    for (let s = 0; s < 600; s++) w.step(DT, 0, 0);
    expect(dropped).toBeGreaterThan(0);
    expect(w.level).toBeGreaterThan(1);
    expect(w.pendingLevelUps).toBe(w.level - 1);
  });
});

describe("thần thông trong trận", () => {
  /** Chọn lựa chọn đầu tiên mỗi lần lên cấp. */
  const autoPick = (w: World) => {
    while (w.openLevelUp()) w.chooseLevelUp(0);
  };

  it("Kiếm tu tự bắn Ngự Kiếm Thuật và diệt được yêu thú mà không cần làm gì", () => {
    const w = new World(START);
    for (let s = 0; s < 60 * 60; s++) {
      w.step(DT, 0, 0);
      autoPick(w);
    }
    expect(w.kills).toBeGreaterThan(20);
    expect(w.damageBySkill.get("ngu-kiem")).toBeGreaterThan(0);
  });

  it("mọi kiểu đòn đều gây được sát thương", () => {
    const kinds = new Map<string, string>();
    for (const s of GAME_DATA.activeSkills)
      if (!s.evolved && !kinds.has(s.kind)) kinds.set(s.kind, s.id);
    for (const [kind, id] of kinds) {
      const w = new World(START);
      w.skills = { ...w.skills, actives: [{ id, level: 8 }] };
      expect(w.chooseLevelUp(-1)).toBe(false); // không có bảng thì không làm gì
      (w as unknown as { applySkills(): void }).applySkills();
      w.fillTo(60);
      for (let s = 0; s < 60 * 8; s++) {
        w.step(DT, 0, 0);
        w.hp = w.maxHp;
      }
      expect(w.damageBySkill.get(id) ?? 0, kind).toBeGreaterThan(0);
    }
  });

  it("lên cấp mở bảng chọn, chọn xong thì thêm thần thông và đóng bảng", () => {
    const w = new World(START);
    w.pendingLevelUps = 1;
    expect(w.openLevelUp()).toBe(true);
    const choices = w.levelUp!;
    expect(choices).toHaveLength(3);
    const pick = choices.findIndex((c) => c.kind === "active" && c.level === 1);
    const idx = pick >= 0 ? pick : 0;
    const chosen = choices[idx]!;
    w.chooseLevelUp(idx);
    expect(w.levelUp).toBeNull();
    expect(w.pendingLevelUps).toBe(0);
    const all = [...w.skills.actives, ...w.skills.passives];
    expect(all.some((s) => s.id === chosen.id && s.level === chosen.level)).toBe(true);
  });

  it("làm mới và cấm tốn lượt; thứ đã cấm không quay lại", () => {
    const w = new World(START);
    w.pendingLevelUps = 1;
    w.openLevelUp();
    const banned = w.levelUp![0]!.id;
    expect(w.banishLevelUp(0)).toBe(true);
    expect(w.skills.banishesLeft).toBe(0);
    expect(w.levelUp!.some((c) => c.id === banned)).toBe(false);
    expect(w.rerollLevelUp()).toBe(true);
    expect(w.rerollLevelUp()).toBe(true);
    expect(w.rerollLevelUp()).toBe(false);
    expect(w.skills.banished).toContain(banned);
  });

  it("mở rương khi đủ điều kiện thì dung hợp Ngự Kiếm Thuật thành Vạn Kiếm Quy Tông", () => {
    const w = new World(START);
    w.skills = {
      ...w.skills,
      actives: [{ id: "ngu-kiem", level: 8 }],
      passives: [{ id: "kiem-tam", level: 1 }],
    };
    const out = w.openChest();
    expect(out.kind).toBe("fused");
    expect(w.arsenal.slotSkill[0]?.id).toBe("van-kiem-quy-tong");
  });

  it("cùng seed và cùng lựa chọn thì trận có thần thông vẫn lặp lại y hệt", () => {
    const run = () => {
      const w = new World(START);
      for (let s = 0; s < 60 * 90; s++) {
        w.step(DT, Math.cos(s / 300), Math.sin(s / 300));
        autoPick(w);
        w.hp = w.maxHp;
      }
      return [...fingerprint(w), w.skills.actives.map((a) => `${a.id}:${a.level}`).join(",")];
    };
    expect(run()).toEqual(run());
  });
});

describe("chỉ số từ server", () => {
  it("dùng máu, công và Tâm ma server trả ở POST /runs", () => {
    const w = new World({
      ...START,
      stats: {
        ...computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA),
        maxHp: 250,
        atk: 20,
        damagePct: -20,
      },
    });
    expect(w.maxHp).toBe(250);
    expect(w.hp).toBe(250);
    expect(w.mods.might).toBe(-20);
    expect(w.baseStats.atk).toBe(20);
  });

  it("không có thì dùng chỉ số gốc", () => {
    const w = new World(START);
    expect(w.baseStats).toMatchObject({ maxHp: 100, atk: 10, damagePct: 0, crit: 5, critDmg: 150 });
  });
});

describe("trang bị trong trận", () => {
  const base = computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA);

  it("pháp bảo cho thêm thần thông khởi đầu, chỉ số trận cộng vào", () => {
    const w = new World({
      ...START,
      stats: { ...base, extraSkills: ["hoa-cau"], mods: { magnet: 50, amount: 1 } },
    });
    expect(w.skills.actives.map((s) => s.id)).toEqual(["ngu-kiem", "hoa-cau"]);
    expect(w.mods.magnet).toBeGreaterThanOrEqual(50);
    expect(w.mods.amount).toBeGreaterThanOrEqual(1);
  });

  it("Niết bàn hồi sinh một lần", () => {
    const w = new World({ ...START, stats: { ...base, talents: ["niet-ban"] } });
    w.hurtPlayer(10_000, true);
    expect(w.status).toBeNull();
    expect(w.hp).toBeCloseTo(w.maxHp / 2);
    w.hurtPlayer(10_000, true);
    expect(w.status).toBe("dead");
  });
});

describe("công pháp trong trận", () => {
  const stats = computeStats(
    {
      realmLevel: 20,
      buffs: [],
      spiritRoot: ["kim"],
      techniques: [
        { techniqueId: "kim-phong-kiem-quyet", quality: "thien", layer: 1 },
        { techniqueId: "ly-hoa-kiem-tam", quality: "pham", layer: 5 },
        { techniqueId: "khoi-moc-hoi-xuan", quality: "pham", layer: 1 },
      ],
    },
    GAME_DATA,
  );

  it("bí thuật thành bị động có sẵn, thần thông riêng vào bảng lên cấp", () => {
    const w = new World({ ...START, stats });
    expect(w.skills.passives).toEqual([{ id: "kiem-tam", level: 3 }]);
    expect(w.mods.might).toBeGreaterThan(0);
    const ids = levelUpCandidates(w.skills, makeCatalog(GAME_DATA)).map((c) => c.id);
    expect(ids).toContain("canh-kim-kiem-khi");
    const plain = new World(START);
    expect(levelUpCandidates(plain.skills, makeCatalog(GAME_DATA)).map((c) => c.id)).not.toContain(
      "canh-kim-kiem-khi",
    );
  });

  it("bí thuật hồi sinh chạy như thiên phú", () => {
    const w = new World({ ...START, stats });
    w.hurtPlayer(1e9, true);
    expect(w.status).toBeNull();
    expect(w.hp).toBeGreaterThan(0);
  });

  it("công kích cùng hệ tăng sát thương thần thông hệ đó", () => {
    const hit = (s: typeof stats) => {
      const w = new World({ ...START, stats: s });
      w.step(DT, 0, 0);
      return w;
    };
    expect(stats.elementDamage.kim).toBeGreaterThan(0);
    // Cùng seed, chỉ khác % sát thương hệ Kim: đòn của Ngự Kiếm (Kim) mạnh hơn.
    const a = hit({ ...stats, secrets: [], elementDamage: {} });
    const b = hit({ ...stats, secrets: [], elementDamage: { kim: 50 } });
    const dmg = (w: World) => {
      for (let s = 0; s < 600; s++) w.step(DT, 0, 0);
      return [...w.damageBySkill.values()].reduce((x, y) => x + y, 0) / Math.max(1, w.kills);
    };
    expect(dmg(b)).toBeGreaterThan(dmg(a));
  });
});

describe("Linh mạch trong trận", () => {
  it("thêm lượt làm mới và cấm", () => {
    const base = computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA);
    const w = new World({ ...START, stats: { ...base, extraRerolls: 2, extraBanishes: 1 } });
    expect(w.skills.rerollsLeft).toBe(GAME_DATA.runRules.baseRerolls + 2);
    expect(w.skills.banishesLeft).toBe(GAME_DATA.runRules.baseBanishes + 1);
  });
});
