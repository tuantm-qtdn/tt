import type { DaoSeed } from "../data/dao-seeds.ts";
import type { GameData } from "../data/index.ts";
import type { Realm } from "../data/schema.ts";

type Data = Pick<GameData, "realms" | "daoSeeds">;

/** Một lần được chọn Đạo chủng: bậc đầu của đại cảnh giới và ba lựa chọn của nó. */
export interface DaoSeedGate {
  readonly realm: Realm;
  readonly seeds: readonly DaoSeed[];
}

/** Mọi lần chọn, theo thứ tự cảnh giới. */
export const daoSeedGates = (data: Data): DaoSeedGate[] =>
  data.realms
    .filter((r) => r.breakthrough)
    .map((realm) => ({ realm, seeds: data.daoSeeds.filter((s) => s.major === realm.major) }));

/** Đạo chủng đang có tác dụng: mỗi đại cảnh giới đã tới một cái; mã lạ bị bỏ qua. */
export function activeDaoSeeds(
  chosen: readonly string[],
  realmLevel: number,
  data: Data,
): DaoSeed[] {
  return daoSeedGates(data).flatMap((g) => {
    if (realmLevel < g.realm.level) return [];
    const seed = g.seeds.find((s) => chosen.includes(s.id));
    return seed ? [seed] : [];
  });
}

/** Các lần chọn còn nợ, cũ nhất trước. Hồ sơ lên cảnh giới từ trước khi có Đạo chủng nợ nhiều lần. */
export function pendingDaoSeeds(
  chosen: readonly string[],
  realmLevel: number,
  data: Data,
): DaoSeedGate[] {
  return daoSeedGates(data).filter(
    (g) =>
      realmLevel >= g.realm.level &&
      g.seeds.length > 0 &&
      !g.seeds.some((s) => chosen.includes(s.id)),
  );
}
