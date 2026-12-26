import type { ItemView } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { groupGear } from "./DoRoi.tsx";

const item = (id: string, templateId: string, quality: string, element: string | null = null) =>
  ({ id, templateId, quality, element }) as unknown as ItemView;

describe("lưới trang bị rơi sau trận", () => {
  it("gộp món cùng mẫu, cùng phẩm, cùng hệ và xếp phẩm cao trước", () => {
    const groups = groupGear([
      item("a", "thanh-ngoc", "pham"),
      item("b", "thao-hai", "linh"),
      item("c", "thanh-ngoc", "linh"),
      item("d", "thanh-ngoc", "pham"),
      item("e", "thanh-ngoc", "pham", "moc"),
    ]);
    expect(groups.map((g) => g.map((i) => i.id))).toEqual([["b"], ["c"], ["a", "d"], ["e"]]);
  });
});
