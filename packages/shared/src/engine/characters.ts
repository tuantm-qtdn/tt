import { REALMS } from "../data/realms.ts";
import { ZONES } from "../data/zones.ts";
import type { Character } from "../data/schema.ts";

/** Những gì cần để xét điều kiện mở khóa tu sĩ. */
export interface UnlockContext {
  readonly realmLevel: number;
  /** Tổng tinh anh đã diệt, lò đan đã luyện, trận thắng (mục 1.8b). */
  readonly elitesKilled?: number;
  readonly crafts?: number;
  readonly wins?: number;
  readonly clearedZones?: readonly string[];
}

/** Đủ điều kiện mở khóa chưa, và dòng mô tả điều kiện cho giao diện. */
export function characterUnlock(c: Character, ctx: UnlockContext): { met: boolean; text: string } {
  const u = c.unlock;
  switch (u.kind) {
    case "default":
      return { met: true, text: "Có sẵn" };
    case "realm":
      return {
        met: ctx.realmLevel >= u.level,
        text: `Đạt ${REALMS[u.level]?.name ?? `cảnh giới ${u.level}`}`,
      };
    case "elites": {
      const n = ctx.elitesKilled ?? 0;
      return {
        met: n >= u.count,
        text: `Diệt ${u.count} tinh anh (${Math.min(n, u.count)}/${u.count})`,
      };
    }
    case "crafts": {
      const n = ctx.crafts ?? 0;
      return {
        met: n >= u.count,
        text: `Luyện ${u.count} lò đan (${Math.min(n, u.count)}/${u.count})`,
      };
    }
    case "wins": {
      const n = ctx.wins ?? 0;
      return {
        met: n >= u.count,
        text: `Thắng ${u.count} trận (${Math.min(n, u.count)}/${u.count})`,
      };
    }
    case "zoneCleared":
      return {
        met: (ctx.clearedZones ?? []).includes(u.zoneId),
        text: `Phá đảo ${ZONES.find((z) => z.id === u.zoneId)?.name ?? u.zoneId}`,
      };
  }
}
