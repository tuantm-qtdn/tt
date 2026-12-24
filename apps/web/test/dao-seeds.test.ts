import { computeStats, GAME_DATA } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { World } from "../src/game/sim/world.ts";

const DT = GAME_DATA.runRules.fixedStep;
const NORMAL = GAME_DATA.monsters.find((m) => m.tier === "normal")!;
const ELITE = GAME_DATA.monsters.find((m) => m.tier === "elite")!;

const world = (...daoSeeds: string[]) =>
  new World({
    seed: "dao",
    zoneId: "thanh-van-son",
    characterId: "kiem-tu",
    viewW: 400,
    viewH: 800,
    stats: { ...computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA), daoSeeds },
  });
/** Đi qua lại quanh một chỗ, hoặc đứng yên. */
const run = (w: World, sec: number, ix = 0) => {
  for (let i = 0; i < Math.round(sec / DT); i++) w.step(DT, ix, 0);
};
/** Trúng một đòn, bỏ qua thời gian bất tử ngắn. */
const hit = (w: World, dmg: number, telegraphed = false) => {
  w.invuln = 0;
  w.hurtPlayer(dmg, telegraphed);
};

describe("Đạo chủng trong trận", () => {
  it("Bàn Thạch: đứng yên thì chịu đòn nhẹ hơn và hồi máu, đi thì không", () => {
    const [plain, stone] = [world(), world("ban-thach-dao-co")];
    for (const w of [plain, stone]) {
      run(w, 1);
      hit(w, 40);
    }
    const lost = (w: World) => w.maxHp - w.hp;
    expect(lost(stone)).toBeCloseTo(lost(plain) * 0.6, 3);
    const before = stone.hp;
    run(stone, 1);
    expect(stone.hp).toBeGreaterThan(before);
    stone.step(DT, 1, 0);
    const moving = stone.hp;
    hit(stone, 40);
    expect(moving - stone.hp).toBeCloseTo(lost(plain), 3);
  });

  it("Kiếm Ý: đủ số yêu thú thì quét yêu thú thường, boss và tinh anh gần như không bị", () => {
    const w = world("kiem-y-dao-co");
    const n = w.addMonster(NORMAL, 60, 0, 1000);
    const e = w.addMonster(ELITE, -60, 0);
    const [nHp, eHp] = [w.mhp[n]!, w.mhp[e]!];
    w.kills = 60;
    w.step(DT, 0, 0);
    expect(w.mhp[n]!).toBeLessThan(nHp * 0.31);
    expect(w.mhp[e]!).toBeGreaterThan(eHp * 0.9);
  });

  it("Bạo Hồn: yêu thú chết thì nổ trúng con ở gần, cùng seed ra cùng kết quả", () => {
    const go = () => {
      const w = world("bao-hon");
      for (let i = 0; i < 200; i++)
        w.addMonster(NORMAL, 100 + (i % 20), Math.floor(i / 20) * 4, 1e6);
      w.step(DT, 0, 0);
      const killed = w.killWithin(112);
      w.step(DT, 0, 0);
      // Yêu thú còn lại bị nổ mất máu nhưng còn sống, nên số diệt chỉ là số bị diệt trực tiếp.
      expect(w.kills).toBe(killed);
      return [...w.mhp];
    };
    const hp = go();
    expect(go()).toEqual(hp);
    expect(hp.some((h, i) => i > 0 && h > 0 && h < 0.5e6 * NORMAL.hp)).toBe(true);
  });

  it("Hộ Đan: máu thấp thì miễn sát thương một lúc, có hồi chiêu", () => {
    const w = world("ho-dan");
    w.hp = w.maxHp * 0.25;
    hit(w, 1);
    const guarded = w.hp;
    expect(guarded).toBeGreaterThan(w.maxHp * 0.3);
    hit(w, 1e6);
    w.drainHp(1e6);
    expect(w.hp).toBe(guarded);
    for (let t = 0; t < 4; t += DT) w.dao.update(DT, 0, 0);
    hit(w, 1e6);
    expect(w.status).toBe("dead");
  });

  it("Xuất Khiếu: né trọn đòn đầu và dịch ra xa, đòn sau vẫn trúng", () => {
    const w = world("xuat-khieu");
    const x = w.px;
    hit(w, 30);
    expect(w.hp).toBe(w.maxHp);
    expect(Math.hypot(w.px - x, w.py)).toBeGreaterThan(50);
    hit(w, 30);
    expect(w.hp).toBeLessThan(w.maxHp);
  });

  it("Luân Hồi: hồi sinh một lần rồi quét yêu thú quanh người", () => {
    const w = world("luan-hoi");
    const i = w.addMonster(NORMAL, 80, 0, 1000);
    hit(w, 1e6);
    expect(w.status).toBeNull();
    expect(w.hp).toBeCloseTo(w.maxHp * 0.2, 3);
    w.step(DT, 0, 0);
    expect(w.malive[i]).toBe(0);
    hit(w, 1e6);
    expect(w.status).toBe("dead");
  });

  it("Hư Thân và Độ Kiếp Kim Thân giảm đòn lớn", () => {
    const w = world("hu-than");
    hit(w, 1e6);
    expect(w.hp).toBeCloseTo(w.maxHp * 0.4, 3);
    const [plain, guard] = [world(), world("kiep-than")];
    hit(plain, 30, true);
    hit(guard, 30, true);
    expect(guard.maxHp - guard.hp).toBeCloseTo((plain.maxHp - plain.hp) / 2, 3);
  });

  it("tăng sát thương có điều kiện: Sát Đan hết giờ, Phá Hư mất khi trúng đòn, Huyết Chiến theo máu", () => {
    const frenzy = world("sat-dan");
    const might = frenzy.mods.might;
    frenzy.killMonster(frenzy.addMonster(ELITE, 200, 0));
    frenzy.dao.update(DT, 0, 0);
    expect(frenzy.mods.might).toBe(might + 25);
    for (let t = 0; t < 21; t += DT) frenzy.dao.update(DT, 0, 0);
    expect(frenzy.mods.might).toBe(might);

    const clean = world("pha-hu");
    for (let t = 0; t < 11; t += DT) clean.dao.update(DT, 0, 0);
    expect(clean.dao.might).toBe(20);
    hit(clean, 1);
    clean.dao.update(DT, 0, 0);
    expect(clean.dao.might).toBe(0);

    const rage = world("huyet-chien");
    rage.hp = rage.maxHp * 0.4;
    rage.dao.update(DT, 0, 0);
    expect(rage.dao.might).toBe(35);
  });

  it("Thiên Nhân Cảm Ứng: cấp chia hết cho 10 được chọn hai lần", () => {
    const w = world("cam-ung");
    expect([9, 10, 11, 20].map((l) => w.dao.picksAt(l))).toEqual([1, 2, 1, 2]);
  });

  it("mang mọi Đạo chủng cùng lúc vẫn chạy ổn", () => {
    const w = world(...GAME_DATA.daoSeeds.map((s) => s.id));
    for (let k = 0; k < 90; k++) {
      run(w, 1, k % 4 < 2 ? 1 : -1);
      while (w.levelUp ?? w.openLevelUp()) w.chooseLevelUp(0);
      w.hp = w.maxHp;
    }
    expect(w.kills).toBeGreaterThan(50);
    expect(Number.isFinite(w.hp + w.px + w.py)).toBe(true);
  });
});
