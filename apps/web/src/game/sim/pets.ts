import {
  atQuality,
  type Pet,
  PET_RULES,
  petBite,
  PETS,
  type QualityId,
  type RunPet,
} from "@tt/shared";
import type { World } from "./world.ts";

export const PET_CAPACITY = 2;
/** Xa tu sĩ quá thì hiện lại bên cạnh. */
const LEASH = 420;

interface Active {
  readonly def: Pet;
  readonly quality: QualityId;
  readonly bite: number;
  x: number;
  y: number;
  cd: number;
  /** Giây tới lần dùng tài kế tiếp (hút linh khí, hồi máu, nổ). */
  wait: number;
  target: number;
}

/**
 * Linh sủng mang từ ngoài vào trận. Có mặt từ giây đầu, không chiếm ô thần thông, không có máu.
 * Hưởng công, % sát thương, hồi chiêu và diện tích của tu sĩ (kể cả bị động trong trận) như một thần
 * thông không lên cấp. Chỉ Ngự thú sư làm chúng mạnh thêm theo cấp trong trận.
 */
export class Pets {
  readonly list: readonly Active[];
  private readonly hits: Int32Array;
  private readonly slow: { readonly radius: number; readonly mult: number } | null;
  private readonly perLevel: number;

  constructor(
    private readonly w: World,
    pets: readonly RunPet[],
  ) {
    const list: Active[] = [];
    for (const p of pets.slice(0, PET_CAPACITY)) {
      const def = PETS.find((d) => d.id === p.id);
      if (!def) continue;
      list.push({
        def,
        quality: p.quality,
        bite: petBite(def, p.quality, p.level),
        x: list.length === 0 ? -28 : 28,
        y: 8,
        cd: 0,
        wait: this.every(def, p.quality),
        target: -1,
      });
    }
    this.list = list;
    this.hits = new Int32Array(list.length > 0 ? w.capacity : 0);
    const s = list.find((p) => p.def.talent.kind === "slow");
    this.slow =
      s?.def.talent.kind === "slow"
        ? {
            radius: s.def.talent.radius,
            mult: 1 - atQuality(s.def.talent.pct, s.quality) / 100,
          }
        : null;
    const t = w.character.talent;
    this.perLevel = t.kind === "summonPerLevel" ? t.pct / 100 : 0;
  }

  private every(def: Pet, q: QualityId): number {
    const t = def.talent;
    if (t.kind === "magnet") return atQuality(t.everySec, q);
    return t.kind === "heal" || t.kind === "nova" ? t.everySec : Infinity;
  }

  /** Nhân tốc độ yêu thú cách người chơi `d`. */
  monsterSpeed(d: number, boss: boolean): number {
    return this.slow && !boss && d <= this.slow.radius ? this.slow.mult : 1;
  }

  update(dt: number): void {
    const w = this.w;
    for (let k = 0; k < this.list.length; k++) {
      const p = this.list[k];
      if (!p) continue;
      p.cd -= dt;
      if (p.target < 0 || !w.malive[p.target]) p.target = this.nearest(p);
      const t = p.target;
      // Không có mục tiêu thì đi sát bên tu sĩ, mỗi con một phía.
      const gx = t >= 0 ? (w.mx[t] ?? 0) : w.px + (k === 0 ? -28 : 28);
      const gy = t >= 0 ? (w.my[t] ?? 0) : w.py + 8;
      if (Math.hypot(p.x - w.px, p.y - w.py) > LEASH) {
        p.x = w.px;
        p.y = w.py;
        p.target = -1;
        continue;
      }
      const d = Math.hypot(gx - p.x, gy - p.y);
      const reach = t >= 0 ? w.monsterRadius(t) + 6 : 2;
      if (d > reach) {
        const step = Math.min(d - reach, PET_RULES.speed * (t >= 0 ? 1.5 : 1.2) * dt);
        p.x += ((gx - p.x) / d) * step;
        p.y += ((gy - p.y) / d) * step;
      }
      if (t >= 0 && p.cd <= 0 && d < PET_RULES.biteRadius + w.monsterRadius(t)) {
        p.cd = PET_RULES.cooldownSec * (1 - Math.min(0.6, w.mods.cooldown / 100));
        const r = PET_RULES.biteRadius * (1 + w.mods.area / 100);
        w.fx.push(w.fxIndex("hit-spark"), p.x, p.y, r);
        this.strike(p, r, 1);
        p.target = -1;
      }
      p.wait -= dt;
      if (p.wait <= 0) {
        p.wait += this.every(p.def, p.quality);
        this.useTalent(p);
      }
    }
  }

  private useTalent(p: Active): void {
    const w = this.w;
    const t = p.def.talent;
    if (t.kind === "magnet") w.magnetizeNear();
    else if (t.kind === "heal")
      w.hp = Math.min(w.maxHp, w.hp + (w.maxHp * atQuality(t.pct, p.quality)) / 100);
    else if (t.kind === "nova") {
      w.fx.push(w.fxIndex("fire-burst"), p.x, p.y, t.radius);
      this.strike(p, t.radius, atQuality(t.mult, p.quality));
    }
  }

  /** Đánh mọi yêu thú trong vòng quanh linh sủng. */
  private strike(p: Active, r: number, mult: number): void {
    const w = this.w;
    const t = p.def.talent;
    const stun = t.kind === "stun" ? atQuality(t.chance, p.quality) / 100 : 0;
    const coefficient = p.bite * mult * (1 + this.perLevel * w.level);
    const n = w.queryMonsters(p.x, p.y, r + w.maxMonsterRadius, this.hits);
    for (let h = 0; h < n; h++) {
      const i = this.hits[h] ?? -1;
      if (i < 0 || !w.malive[i]) continue;
      const rr = r + w.monsterRadius(i);
      const dx = (w.mx[i] ?? 0) - p.x;
      const dy = (w.my[i] ?? 0) - p.y;
      if (dx * dx + dy * dy > rr * rr) continue;
      if (stun > 0 && t.kind === "stun" && w.rngPet.chance(stun)) w.stunMonster(i, t.sec);
      const damage = w.petHit(i, p.def.id, p.def, coefficient);
      if (t.kind === "burn" && damage > 0)
        w.burnMonster(i, (damage * atQuality(t.pct, p.quality)) / 100 / t.sec, t.sec, p.def.id);
    }
  }

  /** Yêu thú gần linh sủng nhất trong tầm quanh tu sĩ, -1 nếu không có. */
  private nearest(p: Active): number {
    const w = this.w;
    const n = w.queryMonsters(w.px, w.py, PET_RULES.range, this.hits);
    let best = -1;
    let min = Infinity;
    for (let h = 0; h < n; h++) {
      const i = this.hits[h] ?? -1;
      if (i < 0 || !w.malive[i]) continue;
      const d = ((w.mx[i] ?? 0) - p.x) ** 2 + ((w.my[i] ?? 0) - p.y) ** 2;
      if (d < min) [min, best] = [d, i];
    }
    return best;
  }
}
