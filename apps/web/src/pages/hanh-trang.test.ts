import type { ItemView } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { fmtStat, itemTotals } from "./HanhTrangPage.tsx";

const item = (over: Partial<ItemView> = {}): ItemView => ({
  id: "x",
  templateId: "thiet-kiem",
  slot: "weapon",
  quality: "pham",
  itemLevel: 0,
  enhanceLevel: 0,
  main: [{ stat: "atk", value: 10 }],
  affixes: [{ id: "a", stat: "atk", value: 2 }],
  talent: null,
  equippedBy: null,
  locked: false,
  ...over,
});

describe("Hành trang", () => {
  it("cộng chỉ số chính đã nhân cường hóa với affix", () => {
    expect(itemTotals(item()).get("atk")).toBe(12);
    expect(itemTotals(item({ enhanceLevel: 5 })).get("atk")).toBeCloseTo(15);
    expect(itemTotals(undefined).size).toBe(0);
  });
  it("định dạng chỉ số kiểu Việt", () => {
    expect(fmtStat("crit", 3.25)).toMatch(/\+3,3%$/);
  });
});
