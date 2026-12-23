import { describe, expect, it } from "vitest";
import {
  GAME_DATA,
  META_NODES,
  checkGameData,
  computeStats,
  metaBlocker,
  metaCost,
  metaEffects,
} from "../src/index.ts";

const node = (id: string) => {
  const n = META_NODES.find((x) => x.id === id);
  if (!n) throw new Error(id);
  return n;
};

describe("Linh mạch", () => {
  it("ít nhất 20 nút, dữ liệu hợp lệ", () => {
    expect(META_NODES.length).toBeGreaterThanOrEqual(20);
    expect(checkGameData(GAME_DATA)).toEqual([]);
  });

  it("chưa mở nút trước thì không mua được; tối đa thì dừng", () => {
    expect(metaBlocker(node("linh-mach-goc"), [])).toBeNull();
    expect(metaBlocker(node("kim-phong"), [])).toBe("LOCKED");
    expect(metaBlocker(node("kim-phong"), [{ nodeId: "linh-mach-goc", level: 1 }])).toBeNull();
    expect(metaBlocker(node("linh-mach-goc"), [{ nodeId: "linh-mach-goc", level: 5 }])).toBe("MAX");
  });

  it("giá tăng theo cấp", () => {
    expect(metaCost(node("linh-mach-goc"), 0)).toBe(100);
    expect(metaCost(node("linh-mach-goc"), 1)).toBe(160);
  });

  it("hiệu ứng vào computeStats: chỉ số, làm mới, cấm, hồi sinh", () => {
    const owned = [
      { nodeId: "linh-mach-goc", level: 3 },
      { nodeId: "lam-moi", level: 2 },
      { nodeId: "cam-thuat", level: 1 },
      { nodeId: "bat-diet", level: 2 },
    ];
    expect(metaEffects(owned, GAME_DATA)).toMatchObject({ rerolls: 2, banishes: 1, revivePct: 30 });
    const plain = computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA);
    const s = computeStats({ realmLevel: 0, buffs: [], meta: owned }, GAME_DATA);
    expect(s.maxHp).toBe(plain.maxHp + 30);
    expect(s).toMatchObject({ extraRerolls: 2, extraBanishes: 1 });
    expect(s.secrets).toContainEqual({ kind: "revive", hpPct: 30 });
  });
});
