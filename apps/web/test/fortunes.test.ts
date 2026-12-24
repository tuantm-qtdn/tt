import {
  computeStats,
  FORTUNE_RULES,
  GAME_DATA,
  makeCatalog,
  modeRules,
  NORMAL_RULES,
  validateRunResult,
} from "@tt/shared";
import { describe, expect, it } from "vitest";
import type { FortuneKind } from "../src/game/sim/fortunes.ts";
import { Cmd, newLog, Recorder, replay } from "../src/game/sim/replay.ts";
import { type RunStart, World } from "../src/game/sim/world.ts";

const DT = GAME_DATA.runRules.fixedStep;
const START: RunStart = {
  seed: "ky-ngo",
  zoneId: "thanh-van-son",
  characterId: "kiem-tu",
  viewW: 400,
  viewH: 800,
  stats: { ...computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA), maxHp: 1e6, atk: 14 },
};

/** Mở bảng kỳ ngộ loại này ngay, không chờ. */
function meet(kind: FortuneKind, start: Partial<RunStart> = {}): World {
  const w = new World({ ...START, ...start });
  w.fortunes.kind = kind;
  w.fortunes.state = "open";
  return w;
}

const run = (w: World, sec: number) => {
  for (let s = 0; s < sec / DT; s++) w.step(DT, 0, 0);
};

// Mô phỏng vài phút trận; máy CI chậm nên nới hạn giờ.
describe("kỳ ngộ", { timeout: 30_000 }, () => {
  it("hiện ở mốc đầu, bước tới thì mở bảng, mặc kệ thì tự đi", () => {
    const w = new World(START);
    run(w, FORTUNE_RULES.firstAtSec + 0.1);
    expect(w.fortunes.state).toBe("idle");
    run(w, FORTUNE_RULES.staySec);
    expect(w.fortunes.state).toBe("none");

    const v = new World(START);
    run(v, FORTUNE_RULES.firstAtSec + 0.1);
    v.slideTo(v.fortunes.x, v.fortunes.y);
    v.step(DT, 0, 0);
    expect(v.fortunes.state).toBe("open");
    expect(v.fortunes.options.length).toBeGreaterThanOrEqual(2);
  });

  it("tháp không có kỳ ngộ", () => {
    const w = new World({ ...START, rules: modeRules("leo-thap") });
    w.clock = 1000;
    w.fortunes.update(DT);
    expect(w.fortunes.state).toBe("none");
  });

  it("thương nhân: đổi máu lấy rương, đổi lượt Làm mới lấy đầy máu, hết lượt thì khóa", () => {
    const w = meet("merchant");
    expect(w.fortunes.choose(0)).toBe(true);
    // Rương có thể nâng sinh lực tối đa, khi đó máu tăng theo tỉ lệ.
    expect(w.hp / w.maxHp).toBeCloseTo(1 - FORTUNE_RULES.merchant.chestHpCost, 5);
    expect([w.chestsOpened, w.encounters.bonusChests]).toEqual([1, 1]);

    const v = meet("merchant");
    v.hp = 5;
    const rerolls = v.skills.rerollsLeft;
    expect(v.fortunes.choose(1)).toBe(true);
    expect([v.hp, v.skills.rerollsLeft]).toEqual([v.maxHp, rerolls - 1]);

    const u = meet("merchant");
    u.skills = { ...u.skills, rerollsLeft: 0 };
    expect(u.fortunes.choose(1)).toBe(false);
    expect(u.fortunes.state).toBe("open");
    expect(u.fortunes.choose(2)).toBe(true);
    expect(u.chestsOpened).toBe(0);
  });

  it("bí động: vào sâu được 2 rương hoặc mất nửa máu, đúng tỉ lệ đã ghi; hái thảo dược thì hồi máu", () => {
    let won = 0;
    const tries = 200;
    for (let k = 0; k < tries; k++) {
      const w = meet("cave", { seed: `dong-${k}` });
      w.fortunes.choose(0);
      if (w.chestsOpened === FORTUNE_RULES.cave.chests) won++;
      else expect([w.chestsOpened, w.hp / w.maxHp]).toEqual([0, 0.5]);
    }
    expect(won / tries).toBeGreaterThan(FORTUNE_RULES.cave.winChance - 0.12);
    expect(won / tries).toBeLessThan(FORTUNE_RULES.cave.winChance + 0.12);

    const w = meet("cave");
    w.hp = w.maxHp * 0.5;
    w.fortunes.choose(1);
    expect(w.hp / w.maxHp).toBeCloseTo(0.8, 5);
  });

  it("thách đấu: thắng được lượt chọn và tăng sát thương, không tính là tinh anh, không rơi rương", () => {
    const w = meet("duel");
    const might = w.mods.might;
    w.fortunes.choose(0);
    const foe = w.fortunes.duelist;
    expect(foe).toBeGreaterThanOrEqual(0);
    w.killMonster(foe);
    w.step(DT, 0, 0);
    expect(w.fortunes.state).toBe("none");
    expect(w.pendingLevelUps).toBe(FORTUNE_RULES.duel.winPicks);
    expect(w.mods.might - might).toBe(FORTUNE_RULES.duel.winMight);
    expect([w.elitesKilled, w.kills, w.encounters.itype.some((t) => t > 0)]).toEqual([0, 0, false]);
    run(w, FORTUNE_RULES.duel.mightSec + 0.1);
    expect(w.mods.might).toBe(might);
  });

  it("thách đấu: hết giờ thì đối thủ rời đi và bị giảm sát thương", () => {
    const w = meet("duel", { stats: { ...START.stats!, atk: 0.001 } });
    const might = w.mods.might;
    w.fortunes.choose(0);
    const foe = w.fortunes.duelist;
    run(w, FORTUNE_RULES.duel.withinSec + 0.1);
    expect(w.fortunes.state).toBe("none");
    expect([w.malive[foe], w.pendingLevelUps]).toEqual([0, 0]);
    expect(w.mods.might - might).toBe(FORTUNE_RULES.duel.loseMight);
  });

  it("đang so tài mà boss tới thì bỏ dở, không thưởng không phạt", () => {
    const w = meet("duel");
    const might = w.mods.might;
    w.fortunes.choose(0);
    w.timeUp = true;
    w.fortunes.update(DT);
    expect([w.fortunes.state, w.fortunes.duelist, w.mods.might]).toEqual(["none", -1, might]);
  });

  it("chơi có kỳ ngộ: dựng lại đúng từ nhật ký, kể cả lúc bảng đang mở, và qua kiểm tra máy chủ", () => {
    const w = new World(START);
    const rec = new Recorder(newLog("run-1", START));
    let met = 0;
    let checkedOpen = false;
    const same = () => {
      rec.log.steps = w.steps;
      const r = replay(structuredClone(rec.log), DT);
      expect(r.toResult()).toEqual(w.toResult());
      expect([r.hp, r.px, r.fortunes.state, r.fortunes.kind, r.mods.might]).toEqual([
        w.hp,
        w.px,
        w.fortunes.state,
        w.fortunes.kind,
        w.mods.might,
      ]);
    };
    for (let s = 0; s < 60 * 640 && !w.ended; s++) {
      while (w.openLevelUp()) {
        rec.cmd(w.steps, Cmd.Choose, 0);
        w.chooseLevelUp(0);
      }
      const f = w.fortunes;
      if (f.state === "open") {
        if (!checkedOpen) same();
        checkedOpen = true;
        met++;
        rec.cmd(w.steps, Cmd.Fortune, 0);
        f.choose(0);
      }
      const dx = f.state === "idle" ? Math.sign(Math.round((f.x - w.px) / 8)) : 0;
      const dy = f.state === "idle" ? Math.sign(Math.round((f.y - w.py) / 8)) : 0;
      rec.move(w.steps, dx, dy);
      w.step(DT, dx, dy);
    }
    expect(met).toBeGreaterThanOrEqual(2);
    same();
    const r = validateRunResult(
      { ...w.toResult(), status: "retreat" },
      { zoneId: START.zoneId, characterId: START.characterId, rules: NORMAL_RULES },
      makeCatalog(GAME_DATA),
    );
    expect(r.ok ? [] : r.issues).toEqual([]);
  }, 60_000);
});
