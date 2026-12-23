import { type MetaEffect, type MetaNode, type MeridianNode } from "@tt/shared";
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
  }
}

export const metaIcon = (n: MetaNode): string =>
  n.effect.kind === "stat" ? `stat-${n.effect.stat}` : "";

export const metaGlyph = (n: MetaNode): string =>
  n.effect.kind === "rerolls"
    ? "↻"
    : n.effect.kind === "banishes"
      ? "⊘"
      : n.effect.kind === "revive"
        ? "✚"
        : "";

export const meridianText = (n: MeridianNode): string =>
  n.stats.map((s) => fmtStat(s.stat, s.value)).join(", ");
