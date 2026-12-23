import { describe, expect, it } from "vitest";
import { CELL, MAX_SCALE, nodeCenter, nodeState, treeBounds, zoomAt } from "./tree-layout.ts";

describe("cây kéo, phóng to", () => {
  it("khung bao và tâm nút", () => {
    const b = treeBounds([
      { x: -2, y: 0 },
      { x: 3, y: 4 },
    ]);
    expect(b).toEqual({ minX: -2, minY: 0, width: 6 * CELL, height: 5 * CELL });
    expect(nodeCenter({ x: -2, y: 0 }, b)).toEqual({ cx: CELL / 2, cy: CELL / 2 });
  });

  it("phóng quanh một điểm giữ điểm đó đứng yên, có giới hạn", () => {
    const v = zoomAt({ x: 10, y: 20, scale: 1 }, 2, 110, 120);
    expect(v).toEqual({ scale: 2, x: -90, y: -80 });
    expect(zoomAt({ x: 0, y: 0, scale: 1.8 }, 2, 0, 0).scale).toBe(MAX_SCALE);
  });

  it("trạng thái nút", () => {
    expect(nodeState(true, false, false)).toBe("owned");
    expect(nodeState(false, false, true)).toBe("locked");
    expect(nodeState(false, true, true)).toBe("open");
    expect(nodeState(false, true, false)).toBe("ready");
  });
});
