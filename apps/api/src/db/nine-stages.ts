import type { SaveData } from "@tt/shared";

/**
 * Trước đây mỗi cảnh giới từ Trúc Cơ có 4 giai (41 bậc), nay có 9 tầng (81 bậc). Mỗi dòng: bậc cũ, tầng
 * mới đầu tiên của nó, chia thành mấy tầng, tu vi một tầng. Số ghi cứng vì là dữ liệu đã lưu, không
 * đổi theo bảng cảnh giới sau này. Migration 0024 dùng đúng bảng này; bản sao lưu cũ thì đổi ở đây.
 */
export const OLD_STAGES: readonly (readonly [
  old: number,
  start: number,
  parts: number,
  part: number,
])[] = [
  [9, 9, 2, 900],
  [10, 11, 2, 1100],
  [11, 13, 2, 1340],
  [12, 15, 3, 1090],
  [13, 18, 2, 1990],
  [14, 20, 2, 2430],
  [15, 22, 2, 2960],
  [16, 24, 3, 2410],
  [17, 27, 2, 4410],
  [18, 29, 2, 5380],
  [19, 31, 2, 6560],
  [20, 33, 3, 5340],
  [21, 36, 2, 9770],
  [22, 38, 2, 11920],
  [23, 40, 2, 14540],
  [24, 42, 3, 11820],
  [25, 45, 2, 21630],
  [26, 47, 2, 26390],
  [27, 49, 2, 32200],
  [28, 51, 3, 26190],
  [29, 54, 2, 47920],
  [30, 56, 2, 58470],
  [31, 58, 2, 71330],
  [32, 60, 3, 58010],
  [33, 63, 2, 116780],
  [34, 65, 2, 142470],
  [35, 67, 2, 173810],
  [36, 69, 3, 141370],
  [37, 72, 3, 195990],
  [38, 75, 3, 239100],
  [39, 78, 2, 437560],
  [40, 80, 1, 1],
];

type Row = Record<string, unknown>;
const stageOf = (level: unknown) => OLD_STAGES.find(([old]) => old === level);

/** Đổi bậc và tu vi của một dòng players hoặc characters, không mất tu vi. */
export function toNineStages(row: Row): Row {
  const s = stageOf(row["realm_level"]);
  if (!s) return row;
  const [, start, parts, part] = s;
  const exp = Number(row["cultivation_exp"] ?? 0);
  const k = Math.min(parts - 1, Math.floor(exp / part));
  return { ...row, realm_level: start + k, cultivation_exp: String(exp - k * part) };
}

/** Bậc ghi trong kết quả trận và nhật ký: chỉ để đọc lại, lấy tầng đầu của giai cũ. */
function renameRealms(row: Row, column: "outcome" | "payload"): Row {
  const data = row[column];
  if (data === null || typeof data !== "object") return row;
  const next: Row = { ...data };
  for (const key of ["realmBefore", "realmAfter"]) {
    const s = stageOf(next[key]);
    if (s) next[key] = s[1];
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
