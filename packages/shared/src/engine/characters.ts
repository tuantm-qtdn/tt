import { REALMS } from "../data/realms.ts";
import type { Character } from "../data/schema.ts";

/** Những gì cần để xét điều kiện mở khóa tu sĩ. */
export interface UnlockContext {
  readonly realmLevel: number;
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
  }
}
