import { describe, expect, it } from "vitest";
import {
  GAME_DATA,
  META_NODES,
  checkGameData,
  computeStats,
  metaBlocker,
  metaCost,
  metaEffects,
  metaSpent,
} from "../src/index.ts";

const node = (id: string) => {
  const n = META_NODES.find((x) => x.id === id);
  if (!n) throw new Error(id);
  return n;
};

describe("Linh mạch", () => {
  it("52 nút, dữ liệu hợp lệ", () => {
    expect(META_NODES).toHaveLength(52);
    expect(checkGameData(GAME_DATA)).toEqual([]);
  });

  it("chưa mở nút trước thì không mua được; tối đa thì dừng", () => {
    expect(metaBlocker(node("linh-mach-goc"), [], GAME_DATA)).toBeNull();
    expect(metaBlocker(node("kim-phong"), [], GAME_DATA)).toBe("LOCKED");
    expect(
      metaBlocker(node("kim-phong"), [{ nodeId: "linh-mach-goc", level: 1 }], GAME_DATA),
    ).toBeNull();
    expect(
      metaBlocker(node("linh-mach-goc"), [{ nodeId: "linh-mach-goc", level: 5 }], GAME_DATA),
    ).toBe("MAX");
  });

  it("Đạo Quả chỉ chọn được một; tẩy tủy tính đủ linh thạch đã tiêu", () => {
    const fruits = META_NODES.filter((n) => n.exclusive);
    expect(fruits).toHaveLength(4);
    const [a, b] = fruits;
    if (!a || !b) throw new Error("thiếu Đạo Quả");
    const roots = [...a.requires, ...b.requires].map((nodeId) => ({ nodeId, level: 1 }));
    expect(metaBlocker(b, roots, GAME_DATA)).toBeNull();
    expect(metaBlocker(b, [...roots, { nodeId: a.id, level: 1 }], GAME_DATA)).toBe("EXCLUSIVE");
    expect(metaSpent([{ nodeId: "linh-mach-goc", level: 2, spent: 490 }])).toBe(490);
    // Mua từ trước khi tăng giá thì hoàn theo giá cũ, không lời.
    expect(metaSpent([{ nodeId: "linh-mach-goc", level: 2, spent: null }])).toBe(100 + 160);
    expect(metaSpent([])).toBe(0);
  });

  it("đường tắt: mở một đầu là mở được đầu kia, không cần nút trước", () => {
    const at = (...ids: string[]) => ids.map((nodeId) => ({ nodeId, level: 1 }));
    expect(metaBlocker(node("moc-linh"), at("thuy-linh"), GAME_DATA)).toBeNull();
    expect(metaBlocker(node("moc-linh"), at("hoa-linh"), GAME_DATA)).toBeNull();
    expect(metaBlocker(node("moc-linh"), at("kim-linh"), GAME_DATA)).toBe("LOCKED");
    expect(metaBlocker(node("quang-vuc"), at("truong-loi"), GAME_DATA)).toBeNull();
  });

  it("Đạo Quả cần đi hết cả hình; mọi nút đều mở tới được", () => {
    const at = (...ids: string[]) => ids.map((nodeId) => ({ nodeId, level: 1 }));
    expect(metaBlocker(node("ho-dao"), at("cuong-khi"), GAME_DATA)).toBe("LOCKED");
    expect(metaBlocker(node("ho-dao"), at("cuong-khi", "truong-sinh-the"), GAME_DATA)).toBeNull();
    const owned: { nodeId: string; level: number }[] = [];
    const next = () =>
      META_NODES.find(
        (n) =>
          !n.exclusive &&
          !owned.some((o) => o.nodeId === n.id) &&
          metaBlocker(n, owned, GAME_DATA) === null,
      );
    for (let n = next(); n; n = next()) owned.push({ nodeId: n.id, level: 1 });
    const fruits = META_NODES.filter((n) => n.exclusive);
    expect(owned).toHaveLength(META_NODES.length - fruits.length);
    for (const n of fruits) expect(metaBlocker(n, owned, GAME_DATA)).toBeNull();
  });

  it("giá tăng theo cấp", () => {
    expect(metaCost(node("linh-mach-goc"), 0)).toBe(200);
    expect(metaCost(node("linh-mach-goc"), 1)).toBe(290);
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
