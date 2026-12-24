/** Icon vẽ trên lưới 8×8, mỗi ô là một pixel. "#" là pixel tô. */
type Glyph =
  | "pause"
  | "reroll"
  | "ban"
  | "lock"
  | "filter"
  | "sort"
  | "back"
  | "settings"
  | "up"
  | "close"
  | "check";

const GLYPHS: Record<Glyph, readonly string[]> = {
  pause: [
    ".##..##.",
    ".##..##.",
    ".##..##.",
    ".##..##.",
    ".##..##.",
    ".##..##.",
    ".##..##.",
    ".##..##.",
  ],
  reroll: [
    "..####.#",
    ".#....##",
    "#....###",
    "#.......",
    ".......#",
    "###....#",
    "##....#.",
    "#.####..",
  ],
  ban: [
    "..####..",
    ".#....#.",
    "#.#....#",
    "#..#...#",
    "#...#..#",
    "#....#.#",
    ".#....#.",
    "..####..",
  ],
  lock: [
    "..####..",
    ".#....#.",
    ".#....#.",
    "########",
    "###..###",
    "###..###",
    "########",
    "########",
  ],
  filter: [
    "########",
    ".######.",
    "..####..",
    "...##...",
    "...##...",
    "...##...",
    "...##...",
    "....#...",
  ],
  sort: [
    "#.....#.",
    "#....###",
    "#.....#.",
    "##....#.",
    "##....#.",
    "###...#.",
    "###...#.",
    "####..#.",
  ],
  back: [
    "...#....",
    "..##....",
    ".#######",
    "########",
    ".#######",
    "..##....",
    "...#....",
    "........",
  ],
  up: [
    "...##...",
    "..####..",
    ".######.",
    "########",
    "...##...",
    "...##...",
    "...##...",
    "........",
  ],
  check: [
    "........",
    ".......#",
    "......##",
    "#....##.",
    "##..##..",
    ".####...",
    "..##....",
    "........",
  ],
  close: [
    "##....##",
    "###..###",
    ".######.",
    "..####..",
    "..####..",
    ".######.",
    "###..###",
    "##....##",
  ],
  settings: [
    "...##...",
    ".#.##.#.",
    "..####..",
    "###..###",
    "###..###",
    "..####..",
    ".#.##.#.",
    "...##...",
  ],
};

/** Mỗi hình gộp thành một path: túi đồ có hàng trăm mũi tên, vẽ từng ô thì trang có hàng vạn phần tử. */
const PATHS = Object.fromEntries(
  Object.entries(GLYPHS).map(([name, rows]) => [
    name,
    rows
      .flatMap((row, y) =>
        [...row.matchAll(/#+/g)].map((m) => `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`),
      )
      .join(""),
  ]),
) as Record<Glyph, string>;

export function PixelIcon({ name, size = 24 }: { name: Glyph; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      className="inline-block shrink-0"
      viewBox="0 0 8 8"
      shapeRendering="crispEdges"
      aria-hidden="true"
      fill="currentColor"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
