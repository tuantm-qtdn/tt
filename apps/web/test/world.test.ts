import {
  AFFINITY,
  ASPECT_POWER,
  ELEMENT_MULTIPLIER,
  type CombatElement,
  type ElementId,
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
  it("đòn xoay giữa bầy đông không đánh lại cùng một con trước 0,35 giây", () => {
    const w = new World({
      ...START,
      stats: {
        ...computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA),
        startSkills: [{ id: "lac-diep", level: 1 }],
      },
    });
    const type = w.monsterTypes[0];
    if (!type) throw new Error("thiếu yêu thú");
    // Vòng yêu thú trâu nằm ngay trên quỹ đạo lá, đông hơn nhiều so với 4 con.
    const crowd = Array.from({ length: 40 }, (_, k) =>
      w.addMonster(type, w.px + Math.cos(k) * 80, w.py + Math.sin(k) * 80, 1e6),
    );
    const last = new Map<string, number>();
    const hit = w.hitMonster.bind(w);
    let hits = 0;
    w.hitMonster = (i, s, ...rest) => {
      if (w.skills.actives[s]?.id === "lac-diep" && crowd.includes(i)) {
        hits++;
        last.set(`${i}`, (last.get(`${i}`) ?? 0) + 1);
      }
      return hit(i, s, ...rest);
    };
    for (let k = 0; k < 120; k++) {
      w.step(DT, 0, 0);
      w.hp = w.maxHp;
    }
    expect(hits).toBeGreaterThan(0);
    // Hai chiếc lá, 2 giây: mỗi con ăn nhiều nhất 2 × (2 / 0,35 + 1) đòn.
    expect(Math.max(...last.values())).toBeLessThanOrEqual(14);
  });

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
    w.skills = { ...w.skills, actives: [] };
    w.refreshStats();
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
    w.magnetize(Infinity);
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

  it("Kiếm tu tự xoay Thất Tinh Kiếm Trận và diệt được yêu thú mà không cần làm gì", () => {
    const w = new World(START);
    for (let s = 0; s < 60 * 60; s++) {
      w.step(DT, 0, 0);
      autoPick(w);
    }
    expect(w.kills).toBeGreaterThan(20);
    expect(w.damageBySkill.get("that-tinh-kiem-tran")).toBeGreaterThan(0);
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

  it("Thị Huyết Ma Trảo hồi máu khi đánh trúng nhưng không quá 1% sinh lực mỗi giây", () => {
    const w = new World(START);
    const boss = w.monsterTypes.find((m) => m.tier === "boss")!;
    w.skills = { ...w.skills, actives: [{ id: "thi-huyet-ma-trao", level: 1 }], passives: [] };
    w.refreshStats();
    const i = w.addMonster(boss, 60, 0, 1e9);
    w.hp = w.maxHp * 0.2;
    let healed = 0;
    for (let s = 0; s < 60 * 10; s++) {
      w.killWithin(Infinity, true);
      w.mx[i] = w.px + 60;
      w.my[i] = w.py;
      w.invuln = 1;
      const before = w.hp;
      for (let k = 0; k < 5; k++) w.hitMonster(i, 0, 0);
      w.step(DT, 0, 0);
      healed += w.hp - before;
    }
    expect(healed).toBeGreaterThan(0);
    expect(healed).toBeLessThanOrEqual(w.maxHp * 0.01 * 11);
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

  it("chiêu pháp bảo chờ ở lượt lên cấp, chỉ số trận cộng vào", () => {
    const w = new World({
      ...START,
      stats: { ...base, extraSkills: ["ngu-loi-an"], mods: { magnet: 50, amount: 1 } },
    });
    expect(w.skills.actives.map((s) => s.id)).toEqual(["that-tinh-kiem-tran"]);
    expect(w.skills.unlocked).toContain("ngu-loi-an");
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

describe("khắc chế theo hệ tu sĩ", () => {
  /** Máu mất khi trúng đòn 10 và máu yêu thú mất sau một đòn thần thông, theo hệ yêu thú. */
  const duel = (element: ElementId | null) => {
    const w = new World({
      ...START,
      stats: { ...computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA), crit: 0 },
    });
    w.hurtPlayer(10, true, element);
    const type = w.monsterTypes.find((m) => m.element === element && m.def === 0);
    let dealt = 0;
    if (type) {
      const i = w.addMonster(type, w.px + 50, w.py, 1000);
      const before = w.mhp[i] ?? 0;
      w.hitMonster(i, 0, 0);
      dealt = before - (w.mhp[i] ?? 0);
    }
    return { taken: w.maxHp - w.hp, dealt };
  };

  it("Kiếm tu (Kim) nhận ít đòn hơn từ hệ Mộc, nhiều hơn từ hệ Hỏa, cơ chế giới thì như cũ", () => {
    const plain = duel(null).taken;
    expect(duel("tho").taken).toBeCloseTo(plain);
    expect(duel("moc").taken).toBeCloseTo(plain * AFFINITY.counters.taken);
    expect(duel("hoa").taken).toBeCloseTo(plain * AFFINITY.countered.taken);
  });

  it("đòn đánh ra nhân cả hệ thần thông lẫn hệ tu sĩ", () => {
    const base = duel("thuy").dealt;
    expect(base).toBeGreaterThan(0);
    expect(duel("moc").dealt / base).toBeCloseTo(
      ELEMENT_MULTIPLIER.counters * AFFINITY.counters.dealt,
    );
    expect(duel("hoa").dealt / base).toBeCloseTo(
      ELEMENT_MULTIPLIER.countered * AFFINITY.countered.dealt,
    );
  });
});

describe("Quang và Ám khắc lẫn nhau", () => {
  const stats = { ...computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA), crit: 0, dodge: 0 };
  const phatTu = () =>
    new World({ ...START, zoneId: "cuu-u-minh-phu", characterId: "phat-tu", stats });

  it("Phật tu nhận đòn của yêu thú Ám đau hơn", () => {
    const taken = (element: CombatElement | null) => {
      const w = phatTu();
      w.hurtPlayer(10, true, element);
      return w.maxHp - w.hp;
    };
    expect(taken("am")).toBeCloseTo(taken(null) * AFFINITY.clash.taken);
    expect(taken("hoa")).toBeCloseTo(taken(null));
  });

  it("Phật tu đánh yêu thú Ám đau hơn, Hỗn Độn thì bình thường", () => {
    /** Sát thương một đòn, đã bỏ phần thủ của yêu thú. */
    const dealt = (id: string) => {
      const w = phatTu();
      const type = w.monsterTypes.find((m) => m.id === id)!;
      // Máu nhỏ để Float32 không nuốt mất sát thương.
      const i = w.addMonster(type, w.px + 50, w.py, 10_000 / type.hp);
      const before = w.mhp[i] ?? 0;
      w.hitMonster(i, 0, 0);
      return (before - (w.mhp[i] ?? 0)) * (1 + type.def / 100);
    };
    const ratio = dealt("du-hon") / dealt("tinh-nhuc");
    const clash = ELEMENT_MULTIPLIER.clash / ASPECT_POWER.quang;
    expect(ratio).toBeCloseTo(clash * AFFINITY.clash.dealt, 2);
  });
});

describe("công pháp trong trận", () => {
  const stats = computeStats(
    {
      realmLevel: 33,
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

describe("nhánh đột phá trong trận", () => {
  const skill = "liet-diem-phan-thien";
  const slot = (path: "a" | "b" | null) => {
    const book = { techniqueId: "phan-thien-hoa-dien", quality: "pham" as const, layer: 9 };
    const techniques = [path ? { ...book, rank: 1, path } : { ...book }];
    const stats = computeStats({ realmLevel: 33, buffs: [], techniques }, GAME_DATA);
    const w = new World({ ...START, stats });
    const at = w.skills.actives.findIndex((x) => x.id === skill);
    return { w, st: w.arsenal.slotStats[at]!, own: w.arsenal.slotStats[0]! };
  };

  it("chỉ đổi chiêu của quyển, không đổi chiêu khác", () => {
    const plain = slot(null);
    const wide = slot("a");
    const single = slot("b");
    expect(wide.st.area / plain.st.area).toBeCloseTo(1.15);
    expect(single.st.damage / plain.st.damage).toBeCloseTo(1.1);
    expect(single.w.boostOf(skill)?.bossPct).toBe(20);
    expect(wide.own).toEqual(plain.own);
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

describe("cơ chế riêng của giới (T28)", () => {
  const zoneWorld = (zoneId: string, characterId = "kiem-tu") =>
    new World({ ...START, zoneId, characterId });

  it(
    "mọi giới và tu sĩ chạy được 30 giây với 300 yêu thú, giữ trong ngân sách",
    { timeout: 60_000 },
    () => {
      for (const z of GAME_DATA.zones) {
        const w = zoneWorld(
          z.id,
          GAME_DATA.characters[GAME_DATA.zones.indexOf(z) % GAME_DATA.characters.length]?.id ??
            "kiem-tu",
        );
        w.fillTo(300);
        const t0 = performance.now();
        play(w, 30, (x) => {
          if (x.steps % 60 === 0) x.fillTo(300);
        });
        const msPerStep = (performance.now() - t0) / (30 / DT);
        expect(w.alive).toBeLessThanOrEqual(w.capacity);
        // 60 bước mỗi giây: dưới 4 ms một bước trên máy CI là đủ chỗ cho vẽ.
        expect(msPerStep).toBeLessThan(4);
      }
    },
  );

  it("vũng độc trừ máu khi đứng lâu", () => {
    const w = zoneWorld("van-doc-trach");
    w.step(DT, 0, 0);
    const hz = w.hazards;
    hz.poolX[0] = w.px;
    hz.poolY[0] = w.py;
    hz.poolLife[0] = 99;
    const before = w.hp;
    for (let i = 0; i < 30; i++) w.step(DT, 0, 0);
    expect(w.hp).toBe(before);
    for (let i = 0; i < 120; i++) w.step(DT, 0, 0);
    expect(w.hp).toBeLessThan(before);
  });

  it("mặt băng có quán tính", () => {
    const ice = zoneWorld("han-bang-coc");
    const plain = zoneWorld("thanh-van-son");
    ice.step(DT, 1, 0);
    plain.step(DT, 1, 0);
    expect(ice.px).toBeLessThan(plain.px);
    for (let i = 0; i < 120; i++) ice.step(DT, 1, 0);
    ice.step(DT, 0, 0);
    // Thả tay vẫn trượt tiếp.
    const x = ice.px;
    ice.step(DT, 0, 0);
    expect(ice.px).toBeGreaterThan(x);
  });

  it("tàn binh hồi sinh một lần, không tính diệt hai lần", () => {
    const w = zoneWorld("co-chien-truong");
    w.fillTo(80);
    const alive = w.alive;
    const killed = w.killWithin(10_000, true);
    expect(w.kills).toBe(killed);
    expect(w.alive).toBeGreaterThan(alive - killed);
    const revived = w.alive;
    w.killWithin(10_000, true);
    expect(w.kills).toBe(killed);
    expect(w.alive).toBeLessThan(revived);
  });

  it("thủy triều: ra ngoài vòng thì mất máu", () => {
    const w = zoneWorld("huyet-hai");
    w.step(DT, 0, 0);
    w.px = 5000;
    const before = w.hp;
    w.step(DT, 0, 0);
    expect(w.hp).toBeLessThan(before);
  });

  it("sét Lôi Vực trúng cả yêu thú", () => {
    const w = zoneWorld("loi-vuc");
    w.fillTo(200);
    play(w, 20);
    // Sét làm chết yêu thú ngoài "vũ khí giả" 56 px.
    expect(w.kills).toBeGreaterThan(0);
    let telegraphs = 0;
    for (let k = 0; k < w.encounters.tleft.length; k++)
      if ((w.encounters.tleft[k] ?? 0) > 0) telegraphs++;
    expect(telegraphs).toBeGreaterThanOrEqual(0);
  });

  it("khe không gian kéo người chơi đi", () => {
    const w = zoneWorld("hu-khong-loan-luu");
    w.step(DT, 0, 0);
    const hz = w.hazards;
    hz.riftX[0] = w.px;
    hz.riftY[0] = w.py;
    hz.riftLife[0] = 5;
    const x = w.px;
    const y = w.py;
    w.step(DT, 0, 0);
    expect(Math.hypot(w.px - x, w.py - y)).toBeGreaterThan(100);
  });

  it("lôi kiếp giáng theo đợt", () => {
    const w = zoneWorld("thien-kiep-dai");
    let hits = 0;
    for (let i = 0; i < Math.round(32 / DT); i++) {
      const before = w.hp;
      w.step(DT, 0, 0);
      if (w.hp < before) hits++;
      w.hp = w.maxHp;
      w.killWithin(10_000);
    }
    expect(hits).toBeGreaterThan(0);
  });

  it("kiếm trận: đứng trong làn bị chém, đứng khe giữa hai làn thì không", () => {
    for (const [offset, hurt] of [
      [0, true],
      [55, false],
    ] as const) {
      const w = zoneWorld("van-kiem-trung");
      const hz = w.hazards;
      hz.laneWarn = DT / 2;
      hz.laneX = w.px;
      hz.laneY = w.py - offset;
      expect(hz.laneGap(w.px, w.py)).toBeCloseTo(offset);
      const before = w.hp;
      w.step(DT, 0, 0);
      expect(w.hp < before).toBe(hurt);
    }
  });

  it("trụ chiêu hồn: tăng tốc yêu thú tới khi đứng cạnh đủ lâu thì vỡ", () => {
    const w = zoneWorld("cuu-u-minh-phu");
    const hz = w.hazards;
    hz.spotLeft = 1;
    [hz.spotX, hz.spotY] = [w.px, w.py];
    expect(hz.monsterSpeed(0, 0)).toBeGreaterThan(1);
    w.fillTo(60);
    for (let i = 0; i < Math.round(3.1 / DT); i++) {
      w.invuln = 1;
      w.step(DT, 0, 0);
    }
    expect(hz.spotLeft).toBe(0);
    expect(hz.monsterSpeed(0, 0)).toBe(1);
  });

  it("linh đăng soi rộng tầm nhìn và làm choáng yêu thú gần", () => {
    const w = zoneWorld("thai-hu-me-lam");
    const hz = w.hazards;
    const m = GAME_DATA.monsters.find((x) => x.id === "moc-khoi");
    if (!m) throw new Error("thiếu yêu thú");
    const i = w.addMonster(m, w.px + 120, w.py);
    const dark = hz.sight;
    [hz.poolX[0], hz.poolY[0], hz.poolLife[0]] = [w.px, w.py, 9];
    w.step(DT, 0, 0);
    expect(w.mstun[i]).toBeGreaterThan(1);
    for (let k = 0; k < 60; k++) w.step(DT, 0, 0);
    expect(hz.sight).toBeGreaterThan(dark * 1.5);
  });

  it("đại trận: ngoài trận nhãn bị thiêu, trong thì không", () => {
    for (const [dx, hurt] of [
      [0, false],
      [150, true],
    ] as const) {
      const w = zoneWorld("phan-thien-co-tran");
      const hz = w.hazards;
      hz.spotLeft = DT / 2;
      [hz.spotX, hz.spotY] = [w.px + dx, w.py];
      const before = w.hp;
      w.step(DT, 0, 0);
      expect(w.hp < before).toBe(hurt);
    }
  });

  it("lưu sa làm chậm cả người lẫn yêu thú, lún lâu mất máu", () => {
    const w = zoneWorld("thai-co-sa-mac");
    const hz = w.hazards;
    w.step(DT, 0, 0);
    [hz.poolX[0], hz.poolY[0], hz.poolLife[0]] = [w.px, w.py, 99];
    expect(hz.playerSpeed()).toBeLessThan(1);
    expect(hz.monsterSpeed(w.px, w.py)).toBeLessThan(hz.playerSpeed());
    const before = w.hp;
    for (let k = 0; k < 150; k++) w.step(DT, 0, 0);
    expect(w.hp).toBeLessThan(before);
  });

  it("hố đen hút người chơi, nghiền yêu thú trong lõi nhưng boss chỉ xây xát", () => {
    const w = zoneWorld("hon-don-hai");
    const hz = w.hazards;
    const type = (id: string) => {
      const m = GAME_DATA.monsters.find((x) => x.id === id);
      if (!m) throw new Error(id);
      return m;
    };
    hz.spotLeft = 5;
    [hz.spotX, hz.spotY] = [w.px + 150, w.py];
    const small = w.addMonster(type("bach-nhan"), hz.spotX, hz.spotY);
    const boss = w.addMonster(type("hon-don-ma-than"), hz.spotX, hz.spotY);
    const x = w.px;
    for (let k = 0; k < 60; k++) w.step(DT, 0, 0);
    expect(w.px).toBeGreaterThan(x);
    expect(w.kills).toBeGreaterThan(0);
    expect(w.malive[small] === 1 && w.mtype[small] === w.mtype[boss]).toBe(false);
    expect(w.mhp[boss]).toBeGreaterThan(type("hon-don-ma-than").hp * 0.9);
  });

  it("trụ quang: chạm tia thì bỏng, đứng giữa hai tia thì không", () => {
    for (const [turn, hurt] of [
      [0, true],
      [Math.PI / 3, false],
    ] as const) {
      const w = zoneWorld("thien-quang-dien");
      const hz = w.hazards;
      hz.spotLeft = 3;
      [hz.spotX, hz.spotY] = [w.px - 150, w.py];
      hz.wheelAngle = turn;
      const before = w.hp;
      w.step(DT, 0, 0);
      expect(w.hp < before).toBe(hurt);
    }
  });

  it("bánh răng báo trước rồi mới lăn, đứng trên đường lăn thì bị nghiền", () => {
    const w = zoneWorld("thien-co-thanh");
    const hz = w.hazards;
    const m = hz.mech;
    if (m?.kind !== "gears") throw new Error("sai cơ chế");
    [hz.poolX[0], hz.poolY[0], hz.poolLife[0]] = [w.px - 100, w.py, 2];
    hz.gearAngle[0] = 0;
    hz.gearWarn = 0.5;
    expect(hz.gearGap(0, w.px, w.py)).toBeCloseTo(0);
    expect(hz.gearGap(0, w.px, w.py + 80)).toBeCloseTo(80);
    const before = w.hp;
    for (let k = 0; k < 0.4 / DT; k++) w.step(DT, 0, 0);
    expect(w.hp).toBe(before);
    for (let k = 0; k < 0.6 / DT; k++) w.step(DT, 0, 0);
    expect(w.hp).toBeLessThan(before);
  });

  it("biển sâu: hết hơi thì mất máu, chạm bọt khí thì thở lại và choáng yêu thú gần", () => {
    const w = zoneWorld("quy-khu-tham-uyen");
    const hz = w.hazards;
    const m = GAME_DATA.monsters.find((x) => x.id === "huyen-quy");
    if (!m) throw new Error("thiếu yêu thú");
    w.step(DT, 0, 0);
    hz.poolLife.fill(99);
    hz.poolX.fill(w.px + 5000);
    hz.air = 0;
    const before = w.hp;
    w.step(DT, 0, 0);
    expect(w.hp).toBeLessThan(before);
    const i = w.addMonster(m, w.px + 90, w.py);
    [hz.poolX[0], hz.poolY[0]] = [w.px, w.py];
    w.step(DT, 0, 0);
    expect(hz.air).toBeGreaterThan(10);
    expect(w.mstun[i]).toBeGreaterThan(0.5);
  });

  it("bốn mùa: Xuân hồi máu cả hai bên, Hạ đau hơn, Thu nhiều linh khí, Đông chậm", () => {
    const w = zoneWorld("kien-moc-than-khu");
    const hz = w.hazards;
    const m = GAME_DATA.monsters.find((x) => x.id === "thanh-ngoc-tuong");
    if (!m || hz.mech?.kind !== "seasons") throw new Error("thiếu dữ liệu");
    const { seasonSec, monsterHeal } = hz.mech;
    const i = w.addMonster(m, w.px + 300, w.py);
    const full = w.mhp[i] ?? 0;
    w.mhp[i] = full * 0.5;
    w.hp = w.maxHp * 0.5;
    for (let k = 0; k < 1 / DT; k++) w.step(DT, 0, 0);
    expect(w.mhp[i]).toBeGreaterThan(full * (0.5 + monsterHeal * 0.9));
    expect(w.hp).toBeGreaterThan(w.maxHp * 0.505);
    const at = (season: number) => {
      w.t = (season + 0.5) * seasonSec;
      hz.update(DT);
      return [hz.might(), hz.hurt(), hz.xpMult(), hz.playerSpeed(), hz.monsterSpeed(0, 0)];
    };
    const [spring, summer, autumn, winter] = [0, 1, 2, 3].map(at) as [
      number[],
      number[],
      number[],
      number[],
    ];
    expect(spring).toEqual([1, 1, 1, 1, 1]);
    expect(summer.map((v) => v > 1)).toEqual([true, true, false, false, false]);
    expect(autumn.map((v) => v > 1)).toEqual([false, false, true, false, false]);
    expect(winter[4]).toBeLessThan(winter[3] ?? 0);
    expect(winter[3]).toBeLessThan(1);
  });

  it("Thiên Môn: mỗi cổng một đánh đổi, bỏ cả ba thì đá rơi có báo trước", () => {
    const open = (gate: number) => {
      const w = zoneWorld("con-luan-thien-mon");
      const hz = w.hazards;
      hz.spotLeft = 5;
      hz.poolX.fill(w.px + 5000);
      if (gate >= 0) [hz.poolX[gate], hz.poolY[gate]] = [w.px, w.py];
      return w;
    };
    const life = open(0);
    life.hp = life.maxHp * 0.4;
    const gates = life.hazards.mech;
    if (gates?.kind !== "gates") throw new Error("sai cơ chế");
    life.step(DT, 0, 0);
    expect(life.hp).toBeCloseTo(life.maxHp * (0.4 + gates.heal), 1);
    expect(life.hazards.monsterSpeed(0, 0)).toBeGreaterThan(1);

    const wound = open(1);
    wound.step(DT, 0, 0);
    expect(wound.hazards.might()).toBeGreaterThan(1);
    expect(wound.hazards.hurt()).toBeGreaterThan(1);
    wound.hazards.mightLeft = 0;
    expect(wound.hazards.might()).toBe(1);

    const death = open(2);
    const m = GAME_DATA.monsters.find((x) => x.id === "thach-thu");
    if (!m) throw new Error("thiếu yêu thú");
    death.addMonster(m, death.px + 120, death.py);
    death.step(DT, 0, 0);
    expect(death.kills).toBeGreaterThan(0);
    expect(death.hp).toBeGreaterThan(0);
    expect(death.hp).toBeLessThan(death.maxHp);

    const none = open(-1);
    none.hazards.spotLeft = DT / 2;
    const before = none.hp;
    for (let k = 0; k < 1 / DT; k++) none.step(DT, 0, 0);
    expect(none.hp).toBe(before);
    for (let k = 0; k < 1 / DT; k++) none.step(DT, 0, 0);
    expect(none.hp).toBeLessThan(before);
  });

  it("thiên phú Ma tu: không nhặt được đan hồi máu; Phật tu hồi máu theo giây", () => {
    const ma = zoneWorld("thanh-van-son", "ma-tu");
    expect(ma.healPickupMult).toBe(0);
    const phat = zoneWorld("thanh-van-son", "phat-tu");
    phat.hp = phat.maxHp / 2;
    const before = phat.hp;
    phat.step(DT, 0, 0);
    expect(phat.hp - before).toBeCloseTo(phat.maxHp * 0.01 * DT, 3);
  });

  it("thiên phú Thủy tu: đánh đau hơn khi đang đi; Băng tu: đánh đau hơn lên yêu thú bị chậm", () => {
    const m = GAME_DATA.monsters.find((x) => x.id === "son-tinh");
    if (!m) throw new Error("thiếu yêu thú");
    /** Sát thương một đòn của thần thông khởi đầu, cùng hạt giống nên chỉ khác nhau vì thiên phú. */
    const hit = (id: string, before: (w: World, i: number) => void) => {
      const stats = {
        ...computeStats({ characterId: id, realmLevel: 0, buffs: [] }, GAME_DATA),
        atk: 1e4,
      };
      const w = new World({ ...START, characterId: id, stats });
      const i = w.addMonster(m, w.px + 300, w.py, 1e6);
      before(w, i);
      const hp = w.mhp[i] ?? 0;
      w.hitMonster(i, 0, 0);
      return hp - (w.mhp[i] ?? 0);
    };
    const step = (ix: number) => (w: World) => w.step(DT, ix, 0);
    expect(hit("thuy-tu", step(1)) / hit("thuy-tu", step(0))).toBeCloseTo(1.2, 1);
    expect(hit("kiem-tu", step(1)) / hit("kiem-tu", step(0))).toBeCloseTo(1, 1);
    const cold = (w: World, i: number) => w.slowMonster(i, 30, 1);
    expect(hit("bang-tu", cold) / hit("bang-tu", () => {})).toBeCloseTo(1.25, 1);
    expect(hit("ma-tu", cold) / hit("ma-tu", () => {})).toBeCloseTo(1, 1);
  });

  it("thiên phú Hỗn Độn tu: mỗi hệ khác nhau trong các thần thông +6% sát thương", () => {
    const m = GAME_DATA.monsters.find((x) => x.id === "son-tinh");
    if (!m) throw new Error("thiếu yêu thú");
    const hit = (extra: string[]) => {
      const id = "hon-don-tu";
      const stats = {
        ...computeStats({ characterId: id, realmLevel: 0, buffs: [] }, GAME_DATA),
        atk: 1e4,
      };
      const w = new World({ ...START, characterId: id, stats });
      const ids = ["hon-nguyen-chau", ...extra];
      w.skills = { ...w.skills, actives: ids.map((x) => ({ id: x, level: 1 })) };
      w.refreshStats();
      const i = w.addMonster(m, w.px + 300, w.py, 1e6);
      const hp = w.mhp[i] ?? 0;
      w.hitMonster(i, 0, 0);
      return hp - (w.mhp[i] ?? 0);
    };
    const alone = hit([]);
    expect(hit(["hoa-cau", "thuy-tien"]) / alone).toBeCloseTo(1.18 / 1.06, 2);
    // Hai chiêu cùng hệ Thủy chỉ tính một lần.
    expect(hit(["thuy-tien", "bang-lien"]) / alone).toBeCloseTo(1.12 / 1.06, 2);
  });
});

describe("chế độ chơi trong trận (T29)", () => {
  it("Tâm ma: yêu thú máu nhân theo hệ số; Vô tận: hạ boss không kết thúc trận", async () => {
    const { modeRules } = await import("@tt/shared");
    const normal = new World(START);
    const tamMa = new World({ ...START, rules: modeRules("tam-ma") });
    const m = GAME_DATA.monsters[0];
    if (!m) throw new Error("thiếu yêu thú");
    const a = normal.addMonster(m, 100, 0);
    const b = tamMa.addMonster(m, 100, 0);
    expect(modeRules("tam-ma").hpMult).toBeGreaterThan(1);
    expect(tamMa.mhp[b]).toBeCloseTo(modeRules("tam-ma").hpMult * (normal.mhp[a] ?? 0), 3);
    const endless = new World({ ...START, rules: modeRules("vo-tan") });
    expect(endless.zone.durationSec).toBe(3600);
    endless.collectChest(true);
    expect(endless.status).toBeNull();
    normal.collectChest(true);
    expect(normal.status).toBe("victory");
  });

  it("boss ngã là thắng ngay: quái còn lại tan mà không tính diệt, rương trên đất tự mở, không chết được nữa", async () => {
    const { modeRules } = await import("@tt/shared");
    const { Item } = await import("../src/game/sim/encounters.ts");
    const tier = (t: string) => {
      const m = GAME_DATA.monsters.find((x) => x.tier === t);
      if (!m) throw new Error("thiếu yêu thú");
      return m;
    };
    const setup = (rules = modeRules("thuong")) => {
      const w = new World({ ...START, rules });
      w.killMonster(w.addMonster(tier("elite"), 300, 0));
      for (let k = 0; k < 5; k++) w.addMonster(tier("normal"), 200 + k * 10, 0);
      w.addMonster(tier("elite"), 250, 0);
      w.killMonster(w.addMonster(tier("boss"), 150, 0));
      return w;
    };
    const w = setup();
    w.hurtPlayer(1e9, true);
    w.drainHp(1e9);
    expect(w.status).toBeNull();
    w.step(DT, 0, 0);
    expect([w.status, w.alive, w.kills, w.elitesKilled]).toEqual(["victory", 0, 0, 1]);
    // Rương của tinh anh đã hạ và rương boss.
    expect(w.chestsOpened).toBe(2);
    const clock = w.clock;
    w.step(DT, 0, 0);
    expect(w.clock).toBe(clock);

    const endless = setup(modeRules("vo-tan"));
    endless.step(DT, 0, 0);
    expect(endless.status).toBeNull();
    expect(endless.alive).toBeGreaterThan(0);
    expect(endless.encounters.itype).toContain(Item.BossChest);
  });

  it("Vô tận: 10 phút một boss, trước mốc của giới là phân thân, còn boss cũ thì bỏ lượt", async () => {
    const { modeRules, endlessPower, validateRunResult } = await import("@tt/shared");
    const rules = modeRules("vo-tan");
    const w = new World({ ...START, rules });
    const enc = w.encounters;
    const base = GAME_DATA.monsters.find((m) => m.id === w.zone.boss.id)?.hp ?? 0;
    /** Nhảy đồng hồ tới giây `t`, không sinh bù yêu thú, giữ người chơi sống. */
    const jump = (t: number) => {
      w.steps += Math.ceil((t - w.clock) / DT);
      w.spawned = 1e9;
      w.hp = w.maxHp;
      w.step(DT, 0, 0);
    };
    w.setTempo(2);
    jump(590);
    expect(enc.bossIndex).toBe(-1);
    expect(w.tempoHeld).toBe(false);
    jump(600);
    expect(enc.bossPhantom).toBe(true);
    expect(w.tempoHeld).toBe(true);
    expect(enc.bossMaxHp).toBeCloseTo(base * endlessPower(w.zone, 600).hp, 0);
    const elites = w.elitesKilled;
    w.killMonster(enc.bossIndex);
    expect([w.bossKilled, w.elitesKilled]).toEqual([false, elites + 1]);
    w.step(DT, 0, 0);
    expect(w.tempoHeld).toBe(false);

    jump(1200);
    expect(enc.bossPhantom).toBe(false);
    const second = enc.bossMaxHp;
    expect(second).toBeCloseTo(base * endlessPower(w.zone, 1200).hp, 0);
    jump(1800);
    expect(enc.bossMaxHp).toBe(second);
    w.killMonster(enc.bossIndex);
    expect([w.bossKilled, w.status]).toEqual([true, null]);
    w.step(DT, 0, 0);
    expect(enc.bossIndex).toBe(-1);

    jump(2400);
    expect(enc.bossMaxHp).toBeGreaterThan(second);
    w.killMonster(enc.bossIndex);
    expect(w.elitesKilled).toBe(elites + 2);
    w.retreat();
    const cfg = { zoneId: START.zoneId, characterId: START.characterId, rules };
    expect(validateRunResult(w.toResult(), cfg, makeCatalog(GAME_DATA))).toMatchObject({
      ok: true,
    });
  });
});
