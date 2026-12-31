import { CHARACTERS, META_NODES, TOWER_NODES, meridianTree, GAME_DATA } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { kinhMachMap, kinhMachName } from "./kinh-mach-map.ts";
import { LINH_MACH_MAP } from "./linh-mach-map.ts";
import { THAP_DO_MAP } from "./thap-do-map.ts";
import {
  blockerOf,
  boxOf,
  fitView,
  lineOf,
  linksOf,
  type MachMap,
  type MachNode,
  MAX_SCALE,
  nextIn,
  NODE,
  nodeAt,
  nodeState,
  zoomAt,
} from "./mach-map.ts";
import { flipPath, parsePath, splitEven } from "./path.ts";

type Bare = Pick<MachNode, "id" | "requires" | "anyOf">;

/** Mọi nút có chỗ, không đè nhau; mọi đường nối bắt đầu và kết thúc đúng tâm nút. */
function checkMap(map: MachMap, nodes: readonly Bare[]) {
  expect(Object.keys(map.spots).sort()).toEqual(nodes.map((n) => n.id).sort());
  const spots = Object.entries(map.spots);
  spots.forEach(([a, p], i) => {
    for (const [b, q] of spots.slice(i + 1)) {
      const gap = Math.hypot(p[0] - q[0], p[1] - q[1]) - ((p[2] ?? NODE) + (q[2] ?? NODE)) / 2;
      expect(gap, `${a} đè ${b}`).toBeGreaterThan(-8);
    }
  });
  const links = linksOf(nodes);
  const keys = new Set(links.flatMap((l) => [`${l.from}>${l.to}`, `${l.to}>${l.from}`]));
  for (const k of [...Object.keys(map.bends), ...Object.keys(map.lines ?? {})])
    expect(keys, "đường vẽ thừa").toContain(k);
  for (const l of links) {
    const line = lineOf(map, l.from, l.to);
    for (const [id, end] of [
      [l.from, line[0]],
      [l.to, line.at(-1)],
    ] as const) {
      const s = map.spots[id];
      expect(end?.[0], `${l.from}>${l.to}`).toBeCloseTo(s?.[0] ?? NaN, 0);
      expect(end?.[1], `${l.from}>${l.to}`).toBeCloseTo(s?.[1] ?? NaN, 0);
    }
  }
  const grouped = map.groups.flatMap((g) => g.nodes);
  expect(new Set(grouped).size).toBe(grouped.length);
  for (const id of grouped) expect(map.spots).toHaveProperty(id);
}

describe("sơ đồ mạch", () => {
  it("Linh mạch đủ chỗ cho mọi nút, đường nối khớp dữ liệu", () =>
    checkMap(LINH_MACH_MAP, META_NODES));

  it("Tháp đồ đủ chỗ cho mọi nút, đường nối khớp dữ liệu", () =>
    checkMap(THAP_DO_MAP, TOWER_NODES));

  it.each(CHARACTERS.map((c) => c.id))("Kinh mạch %s đủ chỗ cho mọi huyệt", (id) =>
    checkMap(kinhMachMap(id), meridianTree(id, GAME_DATA)),
  );

  it("mỗi tu sĩ một hình riêng", () => {
    expect(new Set(CHARACTERS.map((c) => kinhMachName(c.id))).size).toBe(CHARACTERS.length);
  });

  it("nối: đường tắt chỉ vẽ một lần, nhiều nút trước thì cần đủ", () => {
    expect(
      linksOf([
        { id: "a", requires: [], anyOf: ["b"] },
        { id: "b", requires: [], anyOf: ["a"] },
        { id: "c", requires: ["a", "b"] },
      ]),
    ).toEqual([
      { from: "b", to: "a", kind: "any" },
      { from: "a", to: "c", kind: "all" },
      { from: "b", to: "c", kind: "all" },
    ]);
  });
});

describe("đường vẽ", () => {
  it("đọc L và C, lật trái phải", () => {
    expect(parsePath([0, 0], "L10 0 L10 20")).toEqual([
      [0, 0],
      [10, 0],
      [10, 20],
    ]);
    expect(parsePath([0, 0], "C0 10 0 20 -5.5 30").at(-1)).toEqual([-5.5, 30]);
    expect(flipPath("L-10 5 C1 -2 3 4 5 6")).toBe("L10 5 C-1 -2 -3 4 -5 6");
  });

  it("chia đều theo độ dài, các đoạn nối tiếp nhau", () => {
    const parts = splitEven(parsePath([0, 0], "L30 0 L30 30"), 4);
    expect(parts.map((p) => p.at(-1))).toEqual([
      [15, 0],
      [30, 0],
      [30, 15],
      [30, 30],
    ]);
    parts.slice(1).forEach((p, i) => expect(p[0]).toEqual(parts[i]?.at(-1)));
  });
});

describe("khung nhìn", () => {
  const map: MachMap = {
    spots: { a: [0, 0], b: [200, 100, 60] },
    bends: {},
    groups: [],
    art: () => undefined,
  };
  const world = boxOf(map, ["a", "b"], 50);

  it("vừa khít và ở giữa; chạm gần nút là trúng, chạm chỗ trống thì không", () => {
    expect(world).toEqual({ x: -50, y: -50, w: 300, h: 200 });
    const v = fitView(world, world, 150, 200);
    expect(v).toEqual({ scale: 0.5, x: 0, y: 50 });
    expect(nodeAt(map, world, v, 25 + 12 + 10, 75)).toBe("a");
    expect(nodeAt(map, world, v, 125, 125)).toBe("b");
    expect(nodeAt(map, world, v, 75, 100)).toBeNull();
  });

  it("phóng quanh một điểm giữ điểm đó đứng yên, có giới hạn", () => {
    expect(zoomAt({ x: 10, y: 20, scale: 1 }, 2, 110, 120)).toEqual({ scale: 2, x: -90, y: -80 });
    expect(zoomAt({ x: 0, y: 0, scale: 1.8 }, 2, 0, 0).scale).toBe(MAX_SCALE);
  });

  it("trạng thái nút", () => {
    expect(nodeState(true, false, false)).toBe("owned");
    expect(nodeState(false, false, true)).toBe("locked");
    expect(nodeState(false, true, true)).toBe("open");
    expect(nodeState(false, true, false)).toBe("ready");
  });
});

describe("đi tới nút kế tiếp", () => {
  it("lần ngược tới nút gần gốc nhất đang chặn", () => {
    const need: Record<string, string[]> = { a: [], b: ["a"], c: ["a", "b"], d: ["c"] };
    const from = (id: string, opened: string[]) =>
      blockerOf(
        id,
        (x) => need[x] ?? [],
        (x) => opened.includes(x),
      );
    expect(from("d", [])).toBe("a");
    expect(from("d", ["a"])).toBe("b");
    expect(from("d", ["a", "b", "c"])).toBe("d");
  });

  it("vòng lại đầu, không chỉ vào chính nút đang chọn", () => {
    expect(nextIn(["a", "b"], "a")).toBe("b");
    expect(nextIn(["a", "b"], "b")).toBe("a");
    expect(nextIn(["a", "b"], "x")).toBe("a");
    expect(nextIn(["a"], "a")).toBeNull();
    expect(nextIn([], "a")).toBeNull();
  });
});
