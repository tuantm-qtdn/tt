import {
  ELEMENTS,
  wardSeconds,
  type MetaEffect,
  type MetaNode,
  type MeridianNode,
} from "@tt/shared";
import { fmtStat } from "./HanhTrangPage.tsx";

const num = (v: number) => (Math.round(v * 100) / 100).toLocaleString("vi-VN");

/** Hiệu ứng Linh mạch ở `level` cấp (0 thì trả chuỗi rỗng). */
export function metaEffectText(e: MetaEffect, level: number): string {
  if (level <= 0) return "";
  switch (e.kind) {
    case "stat":
      return fmtStat(e.stat, e.perLevel * level);
    case "rerolls":
      return `+${num(e.perLevel * level)} lượt làm mới mỗi trận`;
    case "banishes":
      return `+${num(e.perLevel * level)} lượt cấm mỗi trận`;
    case "revive":
      return `Hồi sinh một lần với ${num(Math.min(100, e.hpPctPerLevel * level))}% sinh lực`;
    case "element":
      return `+${num(e.perLevel * level)}% sát thương hệ ${ELEMENTS.find((x) => x.id === e.element)?.name}`;
    case "bossDamage":
      return `+${num(e.perLevel * level)}% sát thương lên tinh anh và boss`;
    case "healPct":
      return `Đan nhặt trên đất hồi thêm ${num(e.perLevel * level)}%`;
    case "ward":
      return `Đỡ trọn một đòn, tụ lại sau ${num(wardSeconds(e, level))} giây`;
    case "choices":
      return `+${num(e.perLevel * level)} lựa chọn mỗi lần lên cấp`;
    case "startPicks":
      return `Vào trận được chọn ngay ${num(e.perLevel * level)} lần`;
    case "expPct":
      return `+${num(e.perLevel * level)}% tu vi sau trận`;
    case "stonesPct":
      return `+${num(e.perLevel * level)}% linh thạch sau trận`;
    case "insightPct":
      return `+${num(e.perLevel * level)}% Ngộ đạo sau trận`;
    case "herbs":
      return `+${num(e.perLevel * level)} thảo dược mỗi trận`;
    case "stats":
      return e.stats.map((s) => fmtStat(s.stat, s.value)).join(", ");
  }
}

/** Hình trên nút; loại không có hình thì dùng ký tự ở metaGlyph. */
export function metaIcon({ effect: e }: MetaNode): string {
  switch (e.kind) {
    case "stat":
      return `stat-${e.stat}`;
    case "element":
      return `he-${e.element}`;
    case "bossDamage":
      return "stat-might";
    case "healPct":
      return "stat-hp";
    case "ward":
      return "stat-armor";
    case "expPct":
      return "tu-vi";
    case "stonesPct":
      return "linh-thach";
    case "insightPct":
      return "ngo-dao";
    case "stats":
      return `stat-${e.stats[0]?.stat}`;
    default:
      return "";
  }
}

const GLYPHS: Partial<Record<MetaEffect["kind"], string>> = {
  rerolls: "↻",
  banishes: "⊘",
  revive: "✚",
  choices: "+1",
  startPicks: "»",
  herbs: "♣",
};
export const metaGlyph = (n: MetaNode): string => GLYPHS[n.effect.kind] ?? "";

export const meridianText = (n: MeridianNode): string =>
  n.stats.map((s) => fmtStat(s.stat, s.value)).join(", ");
