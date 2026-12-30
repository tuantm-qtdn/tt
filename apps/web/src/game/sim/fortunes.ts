import { combatElement, FORTUNE_RULES as F, type Monster, type Rng } from "@tt/shared";
import type { World } from "./world.ts";

export type FortuneKind = "merchant" | "cave" | "duel";
const KINDS: readonly FortuneKind[] = ["merchant", "cave", "duel"];
const TOUCH = 26;
const TAU = Math.PI * 2;
const pct = (v: number) => `${Math.round(v * 100)}%`;

export interface FortuneOption {
  readonly name: string;
  /** Được gì. */
  readonly gain: string;
  /** Mất gì hoặc rủi ro gì; null là không mất gì. */
  readonly cost: string | null;
  /** Lý do chưa chọn được; null là chọn được. */
  readonly blocked: string | null;
  readonly run: (f: Fortunes) => void;
}

export const FORTUNE_TEXT: Readonly<Record<FortuneKind, { name: string; desc: string }>> = {
  merchant: {
    name: "Thương nhân",
    desc: "Một thương nhân vân du bày hàng giữa bầy yêu thú, không nhận linh thạch.",
  },
  cave: { name: "Bí động", desc: "Cửa động tỏa linh khí. Sâu bên trong có tiếng cơ quan." },
  duel: { name: "Tu sĩ thách đấu", desc: "Một tu sĩ chặn đường, muốn so tài với bạn." },
};

const LEAVE: FortuneOption = {
  name: "Đi tiếp",
  gain: "Bỏ qua, trận đấu như cũ.",
  cost: null,
  blocked: null,
  run: () => {},
};

/** Lựa chọn của từng kỳ ngộ. Số liệu ở shared/data/fortunes.ts. */
const OPTIONS: Readonly<Record<FortuneKind, (w: World) => readonly FortuneOption[]>> = {
  merchant: (w) => [
    {
      name: "Đổi máu lấy rương",
      gain: "Mở ngay 1 rương.",
      cost: `Mất ${pct(F.merchant.chestHpCost)} sinh lực đang có.`,
      blocked: null,
      run: (f) => {
        f.payHp(F.merchant.chestHpCost);
        f.openChests(1);
      },
    },
    {
      name: "Mua linh đan",
      gain: "Hồi đầy sinh lực.",
      cost: `Mất ${F.merchant.healRerolls} lượt Làm mới (đang có ${w.skills.rerollsLeft}).`,
      blocked: w.skills.rerollsLeft < F.merchant.healRerolls ? "Không đủ lượt Làm mới" : null,
      run: () => {
        w.skills = { ...w.skills, rerollsLeft: w.skills.rerollsLeft - F.merchant.healRerolls };
        w.hp = w.maxHp;
        w.notice = "Linh đan: hồi đầy sinh lực";
      },
    },
    LEAVE,
  ],
  cave: () => [
    {
      name: "Vào sâu trong động",
      gain: `${pct(F.cave.winChance)}: mở ${F.cave.chests} rương.`,
      cost: `${pct(1 - F.cave.winChance)}: sập bẫy, mất ${pct(F.cave.trapHpCost)} sinh lực đang có.`,
      blocked: null,
      run: (f) => f.enterCave(),
    },
    {
      name: "Hái thảo dược ở cửa động",
      gain: `Hồi ${pct(F.cave.herbHeal)} sinh lực, chắc chắn được.`,
      cost: null,
      blocked: null,
      run: ({ w }) => {
        w.hp = Math.min(w.maxHp, w.hp + w.maxHp * F.cave.herbHeal);
        w.notice = `Thảo dược: hồi ${pct(F.cave.herbHeal)} sinh lực`;
      },
    },
  ],
  duel: () => [
    {
      name: "Nhận lời",
      gain: `Hạ đối thủ trong ${F.duel.withinSec} giây: thêm ${F.duel.winPicks} lượt chọn thần thông, sát thương +${F.duel.winMight}% trong ${F.duel.mightSec} giây.`,
      cost: `Không kịp: sát thương ${F.duel.loseMight}% trong ${F.duel.mightSec} giây.`,
      blocked: null,
      run: (f) => f.startDuel(),
    },
    { ...LEAVE, name: "Từ chối" },
  ],
};

/**
 * Kỳ ngộ giữa trận. Dùng RNG nhánh riêng: không ghé vào thì yêu thú, đồ rơi vẫn ra như cũ.
 * Khi `state` là "open", màn trận dừng mô phỏng và hiện bảng chọn, giống bảng lên cấp.
 */
export class Fortunes {
  state: "none" | "idle" | "open" | "duel" = "none";
  kind: FortuneKind = "merchant";
  x = 0;
  y = 0;
  /** Giây còn lại trước khi bỏ đi (idle) hoặc hết giờ đấu (duel). */
  left = 0;
  /** % sát thương cộng thêm sau khi đấu; âm là bị giảm. */
  might = 0;
  private mightLeft = 0;
  /** Ô yêu thú của đối thủ; -1 là không đấu. */
  duelist = -1;
  duelMaxHp = 1;
  /** Tu sĩ làm đối thủ, để vẽ. */
  rival: string;
  private strikeIn = 0;
  private nextAt: number = F.firstAtSec;
  private last: FortuneKind | null = null;

  constructor(
    readonly w: World,
    private readonly rng: Rng,
  ) {
    this.rival = w.character.id;
  }

  update(dt: number): void {
    const w = this.w;
    if (this.mightLeft > 0) {
      this.mightLeft -= dt;
      if (this.mightLeft <= 0) this.setMight(0, 0);
    }
    if (this.state === "none") this.appear();
    else if (this.state === "idle") {
      this.left -= dt;
      const dx = w.px - this.x;
      const dy = w.py - this.y;
      if (this.left <= 0 || w.bossTime) this.close();
      else if (dx * dx + dy * dy <= TOUCH * TOUCH) this.state = "open";
    } else if (this.state === "duel") this.updateDuel(dt);
  }

  /** Lựa chọn đang hiện; rỗng khi không mở bảng. */
  get options(): readonly FortuneOption[] {
    return this.state === "open" ? OPTIONS[this.kind](this.w) : [];
  }

  choose(index: number): boolean {
    const o = this.options[index];
    if (!o || o.blocked || this.w.ended) return false;
    this.close();
    o.run(this);
    return true;
  }

  private appear(): void {
    const w = this.w;
    if (w.floors || w.bossTime || w.clock < this.nextAt) return;
    if (w.clock > w.zone.durationSec - F.quietBeforeBossSec) return;
    // Hết suất rương thưởng (chỉ Vô tận mới tới mức này): để phần còn lại cho linh đàn.
    if (w.encounters.bonusChests + F.cave.chests > w.data.runRules.maxBonusChests) return;
    this.kind = this.rng.pick(KINDS.filter((k) => k !== this.last));
    this.last = this.kind;
    const a = this.rng.float(0, TAU);
    w.obstacles.resolve(
      w.px + Math.cos(a) * F.distance,
      w.py + Math.sin(a) * F.distance,
      w.playerRadius,
    );
    this.x = w.obstacles.x;
    this.y = w.obstacles.y;
    this.rival = this.rng.pick(w.data.characters.filter((c) => c.id !== w.character.id)).id;
    this.left = F.staySec;
    this.state = "idle";
    w.notice = `Kỳ ngộ: ${FORTUNE_TEXT[this.kind].name} ở gần đây`;
  }

  /** Chỉ để thử nghiệm: gọi ngay kỳ ngộ kế. */
  summon(): void {
    if (this.state !== "none") return;
    this.nextAt = 0;
    this.appear();
  }

  private close(): void {
    this.state = "none";
    this.nextAt = this.w.clock + F.everySec;
  }

  /** Trả bằng phần sinh lực đang có, nên không bao giờ chết vì đổi chác. */
  payHp(fraction: number): void {
    this.w.hp *= 1 - fraction;
  }

  openChests(n: number): void {
    const w = this.w;
    const got: string[] = [];
    for (let k = 0; k < n; k++) {
      w.encounters.bonusChests++;
      w.collectChest(false);
      if (w.notice) got.push(w.notice);
    }
    w.notice = got.join(" · ");
    w.fx.push(w.fxIndex("level-up"), w.px, w.py, 40);
  }

  enterCave(): void {
    if (this.rng.chance(F.cave.winChance)) {
      this.openChests(F.cave.chests);
      return;
    }
    this.payHp(F.cave.trapHpCost);
    this.w.fx.push(this.w.fxIndex("fire-burst"), this.w.px, this.w.py, 40);
    this.w.notice = "Bí động: sập bẫy!";
  }

  private get duelType(): Monster | undefined {
    const w = this.w;
    return w.monsterTypes.find((m) => m.id === w.zone.elites[0]?.id);
  }

  startDuel(): void {
    const w = this.w;
    const m = this.duelType;
    if (!m) return;
    const hp = F.duel.hpFrom + (F.duel.hpTo - F.duel.hpFrom) * (w.clock / w.zone.durationSec);
    const a = this.rng.float(0, TAU);
    const i = w.addMonster(m, w.px + Math.cos(a) * 120, w.py + Math.sin(a) * 120, hp);
    if (i < 0) return;
    // Không tính là tinh anh: không rương, không linh khí, không vào kết quả gửi máy chủ.
    w.mminion[i] = 1;
    this.duelist = i;
    this.duelMaxHp = w.mhp[i] ?? 1;
    this.strikeIn = F.duel.strikeEverySec;
    this.left = F.duel.withinSec;
    this.state = "duel";
    w.notice = `Thách đấu: hạ đối thủ trong ${F.duel.withinSec} giây`;
  }

  private updateDuel(dt: number): void {
    const w = this.w;
    if (this.duelist < 0) {
      w.pendingLevelUps += F.duel.winPicks;
      this.endDuel(F.duel.winMight, `Thắng so tài: sát thương +${F.duel.winMight}%`);
      return;
    }
    this.left -= dt;
    if (w.bossTime) this.endDuel(0, "Boss tới, trận so tài bỏ dở");
    else if (this.left <= 0)
      this.endDuel(F.duel.loseMight, `Thua so tài: sát thương ${F.duel.loseMight}%`);
    else {
      this.strikeIn -= dt;
      if (this.strikeIn > 0) return;
      this.strikeIn = F.duel.strikeEverySec;
      const m = this.duelType;
      if (!m || (w.mstun[this.duelist] ?? 0) > 0) return;
      const d = F.duel;
      w.encounters.telegraph(
        w.px,
        w.py,
        d.strikeRadius,
        d.strikeDelaySec,
        m.damage * d.strikeDamage,
        false,
        combatElement(m),
      );
    }
  }

  /** World gọi khi yêu thú ở ô i vừa bị hạ. Thưởng để `update` lo, vì lúc này chiêu còn đang đánh. */
  onKill(i: number): void {
    if (this.state === "duel" && i === this.duelist) this.duelist = -1;
  }

  private endDuel(might: number, text: string): void {
    const w = this.w;
    if (this.duelist >= 0) w.dismissMonster(this.duelist);
    this.duelist = -1;
    this.close();
    if (might !== 0) this.setMight(might, F.duel.mightSec);
    w.notice = text;
  }

  private setMight(might: number, sec: number): void {
    this.might = might;
    this.mightLeft = sec;
    this.w.refreshStats();
  }
}
