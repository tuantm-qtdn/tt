import type { SaveData } from "@tt/shared";

/**
 * Trước đây mỗi cảnh giới từ Trúc Cơ có 4 giai (41 bậc), nay có 9 tầng (81 bậc) và tu vi mỗi tầng cũng
 * khác. Mỗi dòng là một tầng mới: bậc cũ nó thuộc về, tu vi cả bậc cũ, tu vi các tầng mới thay cho bậc
 * đó, bậc mới, khoảng tu vi mới của tầng [low, high). Số ghi cứng vì là dữ liệu đã lưu, không đổi theo
 * bảng cảnh giới sau này. Migration 0024 dùng đúng bảng này; bản sao lưu cũ thì đổi ở đây.
 */
export const STAGE_PARTS: readonly (readonly [
  old: number,
  oldExp: number,
  newExp: number,
  level: number,
  low: number,
  high: number | null,
])[] = [
  [0, 300, 450, 0, 0, null],
  [1, 370, 510, 1, 0, null],
  [2, 450, 570, 2, 0, null],
  [3, 540, 640, 3, 0, null],
  [4, 660, 720, 4, 0, null],
  [5, 810, 810, 5, 0, null],
  [6, 990, 910, 6, 0, null],
  [7, 1210, 1030, 7, 0, null],
  [8, 1470, 1150, 8, 0, null],
  [9, 1800, 2390, 9, 0, 1170],
  [9, 1800, 2390, 10, 1170, null],
  [10, 2190, 2610, 11, 0, 1280],
  [10, 2190, 2610, 12, 1280, null],
  [11, 2670, 2840, 13, 0, 1390],
  [11, 2670, 2840, 14, 1390, null],
  [12, 3260, 4740, 15, 0, 1510],
  [12, 3260, 4740, 16, 1510, 3090],
  [12, 3260, 4740, 17, 3090, null],
  [13, 3980, 3500, 18, 0, 1670],
  [13, 3980, 3500, 19, 1670, null],
  [14, 4850, 4180, 20, 0, 2000],
  [14, 4850, 4180, 21, 2000, null],
  [15, 5920, 4980, 22, 0, 2380],
  [15, 5920, 4980, 23, 2380, null],
  [16, 7230, 9340, 24, 0, 2840],
  [16, 7230, 9340, 25, 2840, 5950],
  [16, 7230, 9340, 26, 5950, null],
  [17, 8820, 7760, 27, 0, 3710],
  [17, 8820, 7760, 28, 3710, null],
  [18, 10750, 9250, 29, 0, 4420],
  [18, 10750, 9250, 30, 4420, null],
  [19, 13120, 11050, 31, 0, 5280],
  [19, 13120, 11050, 32, 5280, null],
  [20, 16010, 20700, 33, 0, 6300],
  [20, 16010, 20700, 34, 6300, 13180],
  [20, 16010, 20700, 35, 13180, null],
  [21, 19530, 17180, 36, 0, 8210],
  [21, 19530, 17180, 37, 8210, null],
  [22, 23830, 20500, 38, 0, 9800],
  [22, 23830, 20500, 39, 9800, null],
  [23, 29070, 24460, 40, 0, 11690],
  [23, 29070, 24460, 41, 11690, null],
  [24, 35460, 45840, 42, 0, 13950],
  [24, 35460, 45840, 43, 13950, 29190],
  [24, 35460, 45840, 44, 29190, null],
  [25, 43260, 38060, 45, 0, 18190],
  [25, 43260, 38060, 46, 18190, null],
  [26, 52780, 45420, 47, 0, 21710],
  [26, 52780, 45420, 48, 21710, null],
  [27, 64390, 54200, 49, 0, 25900],
  [27, 64390, 54200, 50, 25900, null],
  [28, 78560, 101570, 51, 0, 30910],
  [28, 78560, 101570, 52, 30910, 64680],
  [28, 78560, 101570, 53, 64680, null],
  [29, 95840, 84320, 54, 0, 40300],
  [29, 95840, 84320, 55, 40300, null],
  [30, 116930, 100620, 56, 0, 48090],
  [30, 116930, 100620, 57, 48090, null],
  [31, 142650, 120070, 58, 0, 57380],
  [31, 142650, 120070, 59, 57380, null],
  [32, 174030, 225000, 60, 0, 68480],
  [32, 174030, 225000, 61, 68480, 143280],
  [32, 174030, 225000, 62, 143280, null],
  [33, 233550, 205460, 63, 0, 98190],
  [33, 233550, 205460, 64, 98190, null],
  [34, 284940, 245190, 65, 0, 117180],
  [34, 284940, 245190, 66, 117180, null],
  [35, 347620, 292590, 67, 0, 139830],
  [35, 347620, 292590, 68, 139830, null],
  [36, 424100, 548290, 69, 0, 166870],
  [36, 424100, 548290, 70, 166870, 349160],
  [36, 424100, 548290, 71, 349160, null],
  [37, 587960, 679340, 72, 0, 210900],
  [37, 587960, 679340, 73, 210900, 436980],
  [37, 587960, 679340, 74, 436980, null],
  [38, 717310, 836900, 75, 0, 259810],
  [38, 717310, 836900, 76, 259810, 538330],
  [38, 717310, 836900, 77, 538330, null],
  [39, 875110, 663190, 78, 0, 320070],
  [39, 875110, 663190, 79, 320070, null],
  [40, 1, 0, 80, 0, null],
];

type Row = Record<string, unknown>;

/**
 * Đổi bậc và tu vi của một dòng players hoặc characters. Giữ tỉ lệ đã đi được trong bậc cũ, nên không
 * ai tụt tầng và ai đang chờ độ kiếp thì vẫn độ kiếp được.
 */
export function toNineStages(row: Row): Row {
  const parts = STAGE_PARTS.filter(([old]) => old === row["realm_level"]);
  for (const [, oldExp, newExp, level, low, high] of parts) {
    const exp = Math.floor((Number(row["cultivation_exp"] ?? 0) * newExp) / oldExp);
    if (exp >= low && (high === null || exp < high))
      return { ...row, realm_level: level, cultivation_exp: String(exp - low) };
  }
  return row;
}

/** Bậc ghi trong kết quả trận và nhật ký: chỉ để đọc lại, lấy tầng đầu của giai cũ. */
function renameRealms(row: Row, column: "outcome" | "payload"): Row {
  const data = row[column];
  if (data === null || typeof data !== "object") return row;
  const next: Row = { ...data };
  for (const key of ["realmBefore", "realmAfter"]) {
    const s = STAGE_PARTS.find(([old]) => old === next[key]);
    if (s) next[key] = s[3];
  }
  return { ...row, [column]: next };
}

/** Bản sao lưu từ trước khi có 9 tầng (version 1). Bản mới hơn giữ nguyên. */
export function saveToNineStages(save: SaveData): SaveData {
  if (save.version >= 2) return save;
  const { tables, history } = save;
  return {
    ...save,
    version: 2,
    tables: {
      ...tables,
      players: tables.players.map(toNineStages),
      characters: tables.characters.map(toNineStages),
    },
    ...(history
      ? {
          history: {
            runs: history.runs.map((r) => renameRealms(r, "outcome")),
            event_log: history.event_log.map((e) => renameRealms(e, "payload")),
          },
        }
      : {}),
  };
}
