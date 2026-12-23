import { computeStats, GAME_DATA, makeCatalog, validateRunResult } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { Item, ITEM_CAPACITY } from "../src/game/sim/encounters.ts";
import { GEM_CAPACITY, World } from "../src/game/sim/world.ts";

const bare = computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA);
const DT = GAME_DATA.runRules.fixedStep;

/** Người chơi máy: đi nhặt vật phẩm, linh khí gần nhất, không có thì đi vòng; lên cấp ưu tiên thần thông. */
function botDirection(w: World, step: number): [number, number] {
  let best = Infinity;
  let tx = 0;
  let ty = 0;
  const enc = w.encounters;
  for (let k = 0; k < ITEM_CAPACITY; k++) {
    if (enc.itype[k] === Item.None) continue;
    const d = Math.hypot((enc.ix[k] ?? 0) - w.px, (enc.iy[k] ?? 0) - w.py);
    if (d < best) [best, tx, ty] = [d, enc.ix[k] ?? 0, enc.iy[k] ?? 0];
  }
  if (best === Infinity) {
    for (let g = 0; g < GEM_CAPACITY; g++) {
      if (!w.gstate[g]) continue;
      const d = Math.hypot((w.gx[g] ?? 0) - w.px, (w.gy[g] ?? 0) - w.py);
      if (d < best && d < 300) [best, tx, ty] = [d, w.gx[g] ?? 0, w.gy[g] ?? 0];
    }
  }
  if (best === Infinity) return [Math.cos(step / 400), Math.sin(step / 400)];
  const d = best || 1;
  return [(tx - w.px) / d, (ty - w.py) / d];
}

function pickLevelUps(w: World) {
  while (w.openLevelUp()) {
    const c = w.levelUp ?? [];
    const i = Math.max(
      0,
      c.findIndex((x) => x.kind === "active"),
    );
    w.chooseLevelUp(i);
  }
}

describe("trọn một trận Thanh Vân Sơn", () => {
  it("chơi đủ 15 phút, gặp tinh anh, boss ra lúc hết giờ, hạ boss, nhặt rương thì thắng; kết quả hợp lệ", () => {
    const w = new World({
      seed: "tron-tran",
      zoneId: "thanh-van-son",
      characterId: "kiem-tu",
      viewW: 400,
      viewH: 800,
      // Sức của người đã chơi vài trận: tay trắng thì chưa hạ nổi boss (xem test/balance).
      stats: { ...bare, atk: 40, maxHp: 400 },
    });
    let step = 0;
    let shrines = 0;
    let sawTelegraph = false;
    while (!w.ended && step < 60 * 60 * 30) {
      const [x, y] = botDirection(w, step);
      w.step(DT, x, y);
      pickLevelUps(w);
      // Máy không né giỏi nên giữ sống để kiểm tra đủ luồng trận; cân bằng độ khó làm riêng.
      w.hp = w.maxHp;
      if (w.encounters.shrineState === "active") shrines++;
      if (!sawTelegraph)
        for (let k = 0; k < 24; k++) if ((w.encounters.tleft[k] ?? 0) > 0) sawTelegraph = true;
      step++;
    }
    expect(w.status).toBe("victory");
    expect(w.encounters.bossSpawned).toBe(true);
    expect(w.bossKilled).toBe(true);
    expect(w.elitesKilled).toBeGreaterThanOrEqual(1);
    expect(w.chestsOpened).toBeGreaterThanOrEqual(1);
    expect(sawTelegraph).toBe(true);
    expect(w.t).toBeGreaterThan(900);
    const r = validateRunResult(
      w.toResult(),
      { zoneId: "thanh-van-son", characterId: "kiem-tu" },
      makeCatalog(GAME_DATA),
    );
    if (!r.ok) throw new Error(r.issues.join("\n"));
    console.log(
      `thắng ở ${w.t.toFixed(0)}s, cấp ${w.level}, diệt ${w.kills}, tinh anh ${w.elitesKilled}, rương ${w.chestsOpened}, linh đàn ${shrines > 0}`,
      w.skills.actives.map((a) => `${a.id}:${a.level}`).join(" "),
    );
  }, 120_000);

  it("tinh anh có thuộc tính: phân thân khi chết không tính là tinh anh, khiên hấp thụ sát thương", () => {
    const w = new World({
      seed: "elite",
      zoneId: "thanh-van-son",
      characterId: "kiem-tu",
      viewW: 400,
      viewH: 800,
    });
    const lang = w.monsterTypes.find((m) => m.id === "lang-vuong")!;
    const i = w.addMonster(lang, w.px + 60, w.py);
    w.encounters.applyTraits(i, 4 | 2); // split + shield
    expect(w.mshield[i]).toBeGreaterThan(0);
    const before = w.alive;
    w.killMonster(i);
    expect(w.elitesKilled).toBe(1);
    expect(w.alive).toBe(before - 1 + GAME_DATA.runRules.eliteTraits.splitCount);
    w.killWithin(200);
    expect(w.elitesKilled).toBe(1);
  });

  it("rút lui thì dừng trận với trạng thái retreat", () => {
    const w = new World({
      seed: "r",
      zoneId: "thanh-van-son",
      characterId: "kiem-tu",
      viewW: 400,
      viewH: 800,
    });
    for (let s = 0; s < 600; s++) w.step(DT, 0, 0);
    w.retreat();
    const t = w.t;
    w.step(DT, 0, 0);
    expect(w.t).toBe(t);
    expect(w.toResult().status).toBe("retreat");
  });
});
