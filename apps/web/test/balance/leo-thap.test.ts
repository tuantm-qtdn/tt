import { modeRules, TOWER_NODES, towerPerks, withTowerTree, ZONE_LADDER } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { playRun } from "./bot.ts";
import { profileEntering } from "./progression.ts";

const SEEDS = ["a", "b"];

/** Tầng cao nhất một lượt của người vừa cày vài trận ở giới bậc `zone` (đếm từ 0), cây nâng `share` phần. */
function reach(zone: number, share: number, seed: string): number {
  const id = ZONE_LADDER[zone]?.id ?? "";
  const p = profileEntering("kiem-tu", id, seed);
  for (let i = 0; i < 6; i++) p.grind(id);
  const tree = TOWER_NODES.map((n) => ({
    nodeId: n.id,
    level: Math.round(n.maxLevel * share),
  })).filter((n) => n.level > 0);
  const perks = towerPerks(tree, Math.max(0, zone - 1));
  const { result } = playRun(
    {
      seed,
      zoneId: ZONE_LADDER[0]?.id ?? "",
      characterId: "kiem-tu",
      viewW: 400,
      viewH: 800,
      stats: withTowerTree(p.stats(), tree),
      rules: { ...modeRules("leo-thap"), perks },
    },
    "thuong",
    6000,
  );
  return result.floorsCleared ?? 0;
}
const average = (zone: number, share = 0) =>
  SEEDS.reduce((sum, s) => sum + reach(zone, share, s), 0) / SEEDS.length;

describe("cân bằng leo tháp", () => {
  it("người mới leo được quá hai trọng nhưng không bay thẳng lên cao", () => {
    const floor = average(0);
    expect(floor).toBeGreaterThan(15);
    expect(floor).toBeLessThan(50);
  }, 180_000);

  it("càng mạnh leo càng cao, Tháp đồ giúp lên cao thêm", () => {
    const mid = average(5);
    expect(mid).toBeGreaterThan(50);
    expect(mid).toBeLessThan(100);
    expect(average(5, 1)).toBeGreaterThan(mid);
  }, 180_000);
});
