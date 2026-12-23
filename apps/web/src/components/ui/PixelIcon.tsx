import type { Tab } from "../../app/tabs.ts";

/** Icon vẽ trên lưới 8×8, mỗi ô là một pixel. "#" là pixel tô. */
const GLYPHS: Record<Tab["icon"], readonly string[]> = {
  home: [
    "...##...",
    "..####..",
    ".######.",
    "########",
    ".#....#.",
    ".#.##.#.",
    ".#.##.#.",
    ".######.",
  ],
  bag: [
    "..####..",
    "..#..#..",
    "########",
    "#......#",
    "#..##..#",
    "#......#",
    "#......#",
    "########",
  ],
  book: [
    "######..",
    "#....##.",
    "#.##.#.#",
    "#....#.#",
    "#.##.#.#",
    "#....#.#",
    "######.#",
    ".#######",
  ],
  person: [
    "..####..",
    "..####..",
    "..####..",
    "...##...",
    ".######.",
    "#.####.#",
    "..#..#..",
    ".##..##.",
  ],
  more: [
    "........",
    "........",
    "........",
    "##.##.##",
    "##.##.##",
    "........",
    "........",
    "........",
  ],
};

export function PixelIcon({ name, size = 24 }: { name: Tab["icon"]; size?: number }) {
  const rows = GLYPHS[name];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 8 8"
      shapeRendering="crispEdges"
      aria-hidden="true"
      fill="currentColor"
    >
      {rows.flatMap((row, y) =>
        [...row].map((c, x) =>
          c === "#" ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null,
        ),
      )}
    </svg>
  );
}
