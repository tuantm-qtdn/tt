import {
  type ActiveSkill,
  effectiveSkillStats,
  maxLevelOf,
  type PassiveSkill,
  type RunStat,
  type SkillKind,
  type SkillStats,
  skillStatsAt,
} from "@tt/shared";
import { AURA_LINGER_SEC, LINGER_TICK_SEC } from "./sim/arsenal.ts";
import type { World } from "./sim/world.ts";

/** Một dòng tác dụng trên thẻ. `from` là trị số trước khi chọn; null là chưa có gì để so. */
export interface SkillLine {
  readonly label: string;
  readonly from: string | null;
  readonly to: string;
}

const num = (v: number, digits = 2) => v.toLocaleString("vi-VN", { maximumFractionDigits: digits });
const sec = (v: number) => `${num(v)} giây`;
const pct = (v: number) => `${num(v, 0)}%`;

/** Cách đánh, theo đúng từng nhánh trong Arsenal.fire. */
const STYLE: Readonly<Record<SkillKind, string>> = {
  homing: "Bắn đuổi",
  explosion: "Nổ vùng",
  aura: "Quanh người",
  lightning: "Giáng ngẫu nhiên",
  arc: "Ném vùng",
  cone: "Quét phía trước",
  beam: "Đường thẳng",
  chain: "Nảy nhiều con",
  vortex: "Hút gom",
  summon: "Triệu hồi",
};

/** Lá, đạn xoay quanh người: hào quang có tốc độ. */
const orbits = (s: ActiveSkill) => s.kind === "aura" && s.base.speed > 0;

export function skillStyle(s: ActiveSkill): string {
  if (orbits(s)) return "Xoay quanh người";
  if (s.kind === "explosion" && s.base.speed === 0 && s.base.duration > 0) return "Trận pháp";
  return STYLE[s.kind];
}

/** Đòn đọng lại, đánh theo nhịp chứ không phải một lần. */
function lingers(s: ActiveSkill, st: SkillStats): boolean {
  switch (s.kind) {
    case "vortex":
      return true;
    case "aura":
      return !orbits(s) && st.duration >= AURA_LINGER_SEC;
    case "explosion":
    case "arc":
    case "cone":
    case "beam":
      return st.duration > 0;
    default:
      return false;
  }
}

/** Tên của `amount` theo kiểu đòn; null là kiểu đòn không dùng tới số lượng. */
function amountLabel(s: ActiveSkill): string | null {
  switch (s.kind) {
    case "aura":
      return orbits(s) ? "Số vật xoay" : null;
    case "lightning":
      return "Số lần giáng";
    case "cone":
    case "beam":
      return "Số hướng đánh";
    case "chain":
      return "Trúng tối đa";
    case "vortex":
      return "Số xoáy";
    case "summon":
      return "Số linh thú";
    case "explosion":
      return s.base.speed > 0 ? "Số đạn" : "Số vùng";
    default:
      return "Số đạn";
  }
}

function areaLabel(s: ActiveSkill): string {
  switch (s.kind) {
    case "homing":
      return "Cỡ đạn";
    case "cone":
    case "beam":
      return "Tầm đánh";
    case "chain":
      return "Tầm nảy";
    default:
      return "Phạm vi";
  }
}

const durationLabel = (s: ActiveSkill) => (s.kind === "homing" ? "Đạn đuổi trong" : "Kéo dài");

/**
 * Tác dụng của thần thông với chỉ số `next`. Có `now` (đang cầm, sắp nâng cấp) thì chỉ ghi thứ thay
 * đổi; chưa có thì ghi các trị số chính.
 */
export function activeLines(
  skill: ActiveSkill,
  now: SkillStats | null,
  next: SkillStats,
): SkillLine[] {
  const out: SkillLine[] = [];
  const add = (label: string, show: (st: SkillStats) => string, always: boolean) => {
    const to = show(next);
    const from = now ? show(now) : null;
    if (from === null ? always : from !== to) out.push({ label, from, to });
  };

  const linger = lingers(skill, next);
  add(
    linger ? `Mỗi ${sec(LINGER_TICK_SEC)}` : "Sát thương",
    (st) => `${pct(st.damage * 100)} Công`,
    true,
  );
  const amount = amountLabel(skill);
  if (amount)
    add(
      amount,
      (st) => (skill.kind === "chain" ? `${st.amount} con` : num(st.amount)),
      next.amount > 1,
    );
  add(skill.kind === "summon" ? "Nhịp vồ" : "Hồi chiêu", (st) => sec(st.cooldown), true);
  if (skill.kind === "homing") add("Mỗi đạn trúng", (st) => `${st.pierce} con`, next.pierce > 1);
  if (linger || orbits(skill) || skill.kind === "homing")
    add(durationLabel(skill), (st) => sec(st.duration), skill.kind !== "homing");
  // Bán kính và tốc độ tính bằng pixel không nói lên gì, nên chỉ ghi tăng thêm bao nhiêu.
  const grow = (label: string, key: "area" | "speed") => {
    if (now && next[key] !== now[key])
      out.push({ label, from: null, to: `+${pct((next[key] / now[key] - 1) * 100)}` });
  };
  grow(areaLabel(skill), "area");
  grow(skill.kind === "summon" ? "Linh thú chạy" : orbits(skill) ? "Xoay" : "Đạn bay", "speed");
  return out;
}

/** Trị số ở cấp 1 và khi đạt cấp tối đa; thứ chỉ tính theo phần tăng thêm thì cấp 1 để trống. */
export function levelSpan(skill: ActiveSkill, damagePct = 0): SkillLine[] {
  const at = (level: number) => {
    const st = skillStatsAt(skill, level);
    return { ...st, damage: st.damage * (1 + damagePct / 100) };
  };
  const first = at(1);
  const last = at(maxLevelOf(skill));
  const grown = activeLines(skill, first, last);
  const base = activeLines(skill, null, first).map((l) => ({
    label: l.label,
    from: l.to,
    to: grown.find((g) => g.label === l.label)?.to ?? l.to,
  }));
  return [...base, ...grown.filter((g) => !base.some((b) => b.label === g.label))];
}

/** Hiệu ứng kèm khi trúng đòn. */
export function riderText(skill: ActiveSkill): string | null {
  const r = skill.rider;
  if (!r) return null;
  switch (r.kind) {
    case "slow":
      return `Làm chậm ${pct(r.pct)} trong ${sec(r.sec)}`;
    case "stun":
      return `${pct(r.chance)} làm choáng ${sec(r.sec)}`;
    case "burn":
      return `Gây thêm ${pct(r.pct)} sát thương trong ${sec(r.sec)}`;
    case "leech":
      return `Hồi máu bằng ${pct(r.pct)} sát thương`;
  }
}

const PASSIVE: Readonly<Record<RunStat, { label: string; unit: string }>> = {
  might: { label: "Sát thương", unit: "%" },
  maxHp: { label: "Sinh lực tối đa", unit: "%" },
  moveSpeed: { label: "Tốc độ di chuyển", unit: "%" },
  magnet: { label: "Tầm hút", unit: "%" },
  area: { label: "Phạm vi", unit: "%" },
  cooldown: { label: "Thời gian chờ", unit: "%" },
  amount: { label: "Số lượng", unit: "" },
  regen: { label: "Hồi mỗi giây", unit: "" },
  armor: { label: "Giáp", unit: "" },
  growth: { label: "Linh khí nhận", unit: "%" },
  luck: { label: "Cơ duyên", unit: "" },
  duration: { label: "Thời lượng", unit: "%" },
};

/** `level` là cấp sau khi chọn. `body` nhân giáp và hồi máu theo sinh lực gốc, như World làm. */
export function passiveLines(
  p: PassiveSkill,
  level: number,
  compare: boolean,
  body: number,
): SkillLine[] {
  const { label, unit } = PASSIVE[p.stat];
  const scale = p.stat === "armor" || p.stat === "regen" ? body : 1;
  const at = (lv: number) => p.values[lv - 1] ?? 0;
  const show = (v: number) => `${p.stat === "cooldown" ? "−" : "+"}${num(v * scale, 1)}${unit}`;
  const to = at(level);
  const from = level > 1 ? at(level - 1) : 0;
  if (compare && to === from) {
    // Vài cấp của Phân Ảnh không tăng gì: nói thẳng, kèm cấp nào mới tăng.
    const next = p.values.findIndex((v, i) => i >= level && v > to);
    const later = next < 0 ? "" : `, cấp ${next + 1} lên ${show(at(next + 1))}`;
    return [{ label, from: null, to: `vẫn ${show(to)}${later}` }];
  }
  return [{ label, from: compare && level > 1 ? show(from) : null, to: show(to) }];
}

export interface SkillEffect {
  /** Cách đánh; null với bị động. */
  readonly style: string | null;
  readonly lines: readonly SkillLine[];
  /** Hiệu ứng kèm khi trúng đòn. */
  readonly rider: string | null;
}

type Ctx = Pick<World, "cat" | "mods" | "character" | "level" | "baseStats" | "data">;

/**
 * Tác dụng của một thần thông hoặc bị động ở cấp `level`, tính cả trang bị và bị động đang có.
 * `compare` là so với cấp ngay trước, dùng cho thẻ lên cấp; không thì ghi trị số đang có.
 */
export function skillEffect(w: Ctx, id: string, level: number, compare: boolean): SkillEffect {
  const active = w.cat.actives.get(id);
  if (active) {
    const at = (lv: number) =>
      effectiveSkillStats(
        active,
        lv,
        w.mods,
        w.character,
        w.level,
        w.baseStats.skillBoosts?.find((b) => b.id === id),
      );
    return {
      style: skillStyle(active),
      lines: activeLines(active, compare && level > 1 ? at(level - 1) : null, at(level)),
      rider: riderText(active),
    };
  }
  const passive = w.cat.passives.get(id);
  const body = w.baseStats.maxHp / w.data.runRules.player.baseHp;
  return {
    style: null,
    lines: passive ? passiveLines(passive, level, compare, body) : [],
    rider: null,
  };
}
