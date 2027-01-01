import { GAME_DATA, type LevelUpChoice, Rng, type RunResult } from "@tt/shared";
import { Item, ITEM_CAPACITY, TELEGRAPH_CAPACITY } from "../../src/game/sim/encounters.ts";
import { Gate } from "../../src/game/sim/hazards.ts";
import { GEM_CAPACITY, type RunStart, World } from "../../src/game/sim/world.ts";

const DT = GAME_DATA.runRules.fixedStep;
/** Số bước giữa hai lần đổi hướng: tay quen 5 lần mỗi giây, tay mới 2 lần. */
const REACT_STEPS = { kem: 30, thuong: 12 } as const;
/** Tay mới thỉnh thoảng bấm nhầm hướng. */
const SLIP = 0.12;
const DIRS = 16;
const LOOK = 110;

export type BotSkill = "kem" | "thuong";

/**
 * Chấm điểm một hướng đi: tránh yêu thú, vòng báo trước và cơ chế giới; kéo về linh khí, vật phẩm.
 * Bot "kem" (người mới) phản ứng chậm, không để ý vòng báo trước và đôi khi đi nhầm hướng.
 */
function choose(w: World, skill: BotSkill): [number, number] {
  const near: number[] = [];
  for (let i = 0; i < w.capacity; i++) {
    if (!w.malive[i]) continue;
    const d = Math.hypot((w.mx[i] ?? 0) - w.px, (w.my[i] ?? 0) - w.py);
    if (d < LOOK * 1.6 + w.monsterRadius(i)) near.push(i);
  }
  const enc = w.encounters;
  let gx = 0;
  let gy = 0;
  let best = 0;
  const want = (x: number, y: number, value: number) => {
    const d = Math.hypot(x - w.px, y - w.py);
    const v = value / (d + 40);
    if (v > best) [best, gx, gy] = [v, x - w.px, y - w.py];
  };
  for (let g = 0; g < GEM_CAPACITY; g++)
    if (w.gstate[g] === 1) {
      const dx = (w.gx[g] ?? 0) - w.px;
      const dy = (w.gy[g] ?? 0) - w.py;
      if (dx * dx + dy * dy < 260 * 260) want(w.gx[g] ?? 0, w.gy[g] ?? 0, 1);
    }
  const hurt = w.hp / w.maxHp;
  for (let k = 0; k < ITEM_CAPACITY; k++) {
    const t = enc.itype[k];
    if (t === Item.None || t === undefined) continue;
    if (t === Item.Heal && (hurt > 0.7 || w.healPickupMult === 0)) continue;
    want(enc.ix[k] ?? 0, enc.iy[k] ?? 0, t === Item.Heal ? 8 : 4);
  }
  if (enc.shrineState === "idle") want(enc.shrineX, enc.shrineY, 2.5);
  if (w.fortunes.state === "idle") want(w.fortunes.x, w.fortunes.y, 3);
  const hz = w.hazards;
  const mech = hz.mech;
  if (mech?.kind === "soulPillar" && hz.spotLeft > 0) want(hz.spotX, hz.spotY, 5);
  if (mech?.kind === "fog")
    for (let k = 0; k < hz.poolCount; k++) want(hz.poolX[k] ?? 0, hz.poolY[k] ?? 0, 2);
  if (mech?.kind === "breath" && hz.air < mech.maxSec * 0.7)
    for (let k = 0; k < hz.poolCount; k++)
      want(hz.poolX[k] ?? 0, hz.poolY[k] ?? 0, hz.air < mech.maxSec * 0.35 ? 12 : 3);
  // Thiên Môn: yếu máu thì Sinh, bị vây lúc khỏe thì Tử, còn lại Thương.
  if (mech?.kind === "gates" && hz.spotLeft > 0) {
    const gate = hurt < 0.6 ? Gate.Life : near.length > 12 && hurt > 0.8 ? Gate.Death : Gate.Wound;
    want(hz.poolX[gate] ?? 0, hz.poolY[gate] ?? 0, 8);
  }
  const gl = Math.hypot(gx, gy) || 1;

  const speed = w.moveSpeed;
  let top = -Infinity;
  let out: [number, number] = [0, 0];
  const tide = w.hazards.mech?.kind === "tide" ? w.hazards.tideRadius : Infinity;
  for (let a = -1; a < DIRS; a++) {
    const ux = a < 0 ? 0 : Math.cos((a / DIRS) * Math.PI * 2);
    const uy = a < 0 ? 0 : Math.sin((a / DIRS) * Math.PI * 2);
    let score = best > 0 ? ((ux * gx + uy * gy) / gl) * 1.2 : 0;
    // Hai mốc nhìn trước: sắp tới và xa hơn, để không chui vào bầy.
    for (const s of [0.25, 0.7]) {
      const x = w.px + ux * speed * s;
      const y = w.py + uy * speed * s;
      for (const i of near) {
        const m = w.monsterTypes[w.mtype[i] ?? 0];
        if (!m) continue;
        const mx = w.mx[i] ?? 0;
        const my = w.my[i] ?? 0;
        // Yêu thú cũng tiến lại gần trong lúc đó.
        const d0 = Math.hypot(w.px - mx, w.py - my) || 1;
        const adv = Math.min(
          d0,
          m.speed * (w.mspeed[i] ?? 1) * w.rules.speedMult * w.pace.monsterSpeed * s * 0.6,
        );
        const ex = mx + ((w.px - mx) / d0) * adv;
        const ey = my + ((w.py - my) / d0) * adv;
        const gap = Math.hypot(x - ex, y - ey) - m.radius - w.playerRadius;
        if (gap < 0) score -= 6;
        else if (gap < 50) score -= 1.5 * (1 - gap / 50);
      }
      if (skill !== "kem")
        for (let k = 0; k < TELEGRAPH_CAPACITY; k++) {
          const left = enc.tleft[k] ?? 0;
          if (left <= 0) continue;
          const d = Math.hypot(x - (enc.tx[k] ?? 0), y - (enc.ty[k] ?? 0)) - (enc.tr[k] ?? 0);
          if (d < 8) score -= 12 * (1 - d / Math.max(1, enc.tr[k] ?? 1));
        }
      if (skill !== "kem")
        w.eliteMoves.eachLane((lx, ly, angle, length, half) => {
          const along = (x - lx) * Math.cos(angle) + (y - ly) * Math.sin(angle);
          const across = Math.abs((y - ly) * Math.cos(angle) - (x - lx) * Math.sin(angle));
          const inside = half + w.playerRadius + 6 - across;
          if (inside > 0 && along > 0 && along < length + 20) score -= 6 + inside / 8;
        });
      if (skill !== "kem")
        for (const z of enc.moves.shapes) {
          if (!z.on || z.wait > 0 || (z.leech > 0 && !z.fired && z.warn > 1.2)) continue;
          // Vật bay: xét chỗ nó sẽ tới lúc đó.
          const fly = z.fired ? s : 0;
          const deep = enc.moves.depth(z, x - z.vx * fly, y - z.vy * fly) + 6;
          if (deep > 0) score -= 6 + deep / 8;
        }
      if (mech?.kind === "poisonPools" || mech?.kind === "quicksand")
        for (let k = 0; k < hz.poolCount; k++)
          if (Math.hypot(x - (hz.poolX[k] ?? 0), y - (hz.poolY[k] ?? 0)) < mech.radius + 4)
            score -= 3;
      if (mech?.kind === "swordLanes" && skill !== "kem" && hz.laneWarn > 0) {
        const inside = mech.width / 2 + 6 - hz.laneGap(x, y);
        if (inside > 0) score -= 4 + inside / 4;
      }
      if (mech?.kind === "shelter" && hz.spotLeft > 0) {
        const over = Math.hypot(x - hz.spotX, y - hz.spotY) - mech.radius * 0.6;
        if (over > 0) score -= 4 + over / 10;
      }
      if (mech?.kind === "sunWheel" && skill !== "kem") {
        const inside = mech.width / 2 + 10 - hz.beamGap(x, y, s);
        if (inside > 0) score -= 4 + inside / 4;
      }
      if (mech?.kind === "gears" && skill !== "kem")
        for (let k = 0; k < hz.poolCount; k++) {
          const inside = mech.radius + 8 - hz.gearGap(k, x, y, s);
          if (inside > 0) score -= 4 + inside / 6;
        }
      if (mech?.kind === "blackHole" && hz.spotLeft > 0) {
        const d = Math.hypot(x - hz.spotX, y - hz.spotY);
        if (d < mech.core * 3) score -= 10 * (1 - d / (mech.core * 3));
      }
      // Càng ra ngoài thủy triều càng bị trừ, để ở ngoài thì biết đường quay vào.
      const over = Math.hypot(x, y) - (tide - 30);
      if (over > 0) score -= 10 + over / 10;
    }
    // Tường phòng tháp: đứng sát tường là hết đường lùi.
    const wall =
      Math.hypot(w.px + ux * speed * 0.5, w.py + uy * speed * 0.5) - (w.obstacles.room - 60);
    if (wall > 0) score -= 2 + wall / 20;
    if (score > top) [top, out] = [score, [ux, uy]];
  }
  return out;
}

/** Chọn thần thông như người chơi biết chơi: nâng cái đang có trước, ưu tiên công kích và sinh tồn. */
function rate(w: World, c: LevelUpChoice): number {
  if (c.kind === "fallback") return 0;
  if (c.kind === "active") {
    const n = w.skills.actives.length;
    return c.level > 1 ? 10 + c.level : n < 4 ? 11 : 6;
  }
  const good: Record<string, number> = {
    "kiem-tam": 9,
    "ngung-than": 9,
    "linh-hai": 8.5,
    "phan-anh": 8,
    "kim-than": 8,
    "hoa-tam": 7,
    "truong-sinh": 7,
    "than-hanh": 7,
  };
  const pairs = w.data.fusions.some(
    (f) => f.passive === c.id && w.skills.actives.some((s) => s.id === f.skill),
  );
  return (good[c.id] ?? 4) + (pairs ? 3 : 0) + (c.level > 1 ? 0.5 : 0);
}

function levelUps(w: World): void {
  while (w.openLevelUp()) {
    const cs = w.levelUp ?? [];
    let i = 0;
    cs.forEach((c, k) => {
      if (rate(w, c) > rate(w, cs[i] as LevelUpChoice)) i = k;
    });
    w.chooseLevelUp(i);
  }
}

/** Chọn kỳ ngộ như người chơi cẩn thận: còn nhiều máu mới đem máu ra đổi, thách đấu thì luôn nhận. */
function meet(w: World): void {
  const f = w.fortunes;
  if (f.state !== "open") return;
  const healthy = w.hp > w.maxHp * 0.65;
  if (f.kind === "merchant") {
    if (healthy) f.choose(0);
    else if (!f.choose(1)) f.choose(2);
  } else f.choose(f.kind === "cave" && !healthy ? 1 : 0);
}

/** Chọn cửa tháp như người chơi cẩn thận: yếu máu thì tránh cấm hồi và cuồng nộ. */
function pickDoor(w: World): void {
  const offer = w.doorOffer;
  if (!offer) return;
  const healthy = w.hp > w.maxHp * 0.7;
  const order = healthy
    ? [
        "phi-thang",
        "toc-chien",
        "tinh-anh",
        "cam-hoi",
        "thiet-giap",
        "loi-tran",
        "cuong-no",
        "bay-dan",
      ]
    : [
        "phi-thang",
        "bay-dan",
        "toc-chien",
        "tinh-anh",
        "thiet-giap",
        "loi-tran",
        "cuong-no",
        "cam-hoi",
      ];
  const best = [...offer].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))[0];
  w.chooseDoor(best ? offer.indexOf(best) : 0);
}

export interface BotRun {
  readonly result: RunResult;
  /** Phần máu mất cộng dồn mỗi 60 giây, tính theo máu tối đa. */
  readonly lostPerMin: readonly number[];
  readonly bossSec: number;
}

/** Chơi hết một trận không cần Phaser. `maxSec` để cắt trận vô tận. */
export function playRun(
  start: RunStart,
  skill: BotSkill = "thuong",
  maxSec = 2400,
  tempo = 0,
): BotRun {
  const w = new World(start);
  w.setTempo(tempo);
  const lost: number[] = [];
  let dir: [number, number] = [0, 0];
  let away: [number, number] = [0, 0];
  let [sx, sy, detour] = [Infinity, Infinity, 0];
  const slip = Rng.fromSeed(`bot-${start.seed}`);
  for (let step = 0; !w.ended && w.t < maxSec; step++) {
    if (step % REACT_STEPS[skill] === 0) {
      dir = choose(w, skill);
      if (skill === "kem" && slip.chance(SLIP)) {
        const a = slip.float(0, Math.PI * 2);
        dir = [Math.cos(a), Math.sin(a)];
      }
    }
    // Kẹt sau vật cản: đi ngẫu nhiên một lúc như người chơi vòng qua.
    if (step % 90 === 0) {
      if (Math.hypot(w.px - sx, w.py - sy) < 12) detour = step + 45;
      [sx, sy] = [w.px, w.py];
      const a = slip.float(0, Math.PI * 2);
      away = [Math.cos(a), Math.sin(a)];
    }
    if (step < detour) dir = away;
    const before = w.hp / w.maxHp;
    w.step(DT, dir[0], dir[1]);
    levelUps(w);
    meet(w);
    pickDoor(w);
    const m = Math.floor(w.t / 60);
    lost[m] = (lost[m] ?? 0) + Math.max(0, before - w.hp / w.maxHp);
  }
  return {
    result: w.toResult(),
    lostPerMin: Array.from(lost, (v) => v ?? 0),
    bossSec: Math.max(0, w.clock - w.zone.durationSec),
  };
}
