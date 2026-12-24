import type { GameState } from "../contracts/player.ts";
import { GAME_DATA, type GameData } from "../data/index.ts";
import type { Character, GearSlot } from "../data/schema.ts";
import { carriedPets } from "./pets.ts";
import { characterRow } from "./characters.ts";
import { wornTechniques } from "./techniques.ts";
import { computeStats, type EquippedGear, type PlayerRunStats, type StatsInput } from "./stats.ts";

type Player = NonNullable<GameState["player"]>;

/** Món đồ đủ để so sánh; ItemView khớp kiểu này. */
export interface SheetItem extends EquippedGear {
  readonly id: string;
  readonly slot: GearSlot;
  readonly equippedBy: string | null;
}

export const SHEET_STATS = [
  "hp",
  "atk",
  "armor",
  "might",
  "dodge",
  "crit",
  "regen",
  "critDmg",
  "lifesteal",
  "cooldown",
  "moveSpeed",
  "area",
  "luck",
  "amount",
  "magnet",
  "duration",
  "growth",
] as const;
export type SheetStat = (typeof SHEET_STATS)[number];
export type SheetValues = Readonly<Record<SheetStat, number>>;

export type SheetSource =
  | "realm"
  | "gear"
  | "techniques"
  | "meridians"
  | "daoTam"
  | "meta"
  | "buffs"
  | "pets"
  | "tier"
  | "root"
  | "talent";

export interface CharacterSheet {
  readonly values: SheetValues;
  /** Phần mỗi nguồn góp vào, cộng lại đúng bằng `values`. */
  readonly sources: readonly {
    readonly source: SheetSource;
    readonly values: SheetValues;
    /** Lực chiến tăng thêm nhờ nguồn này. */
    readonly power: number;
  }[];
  readonly power: number;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Đầu vào computeStats của một tu sĩ, dựng từ GET /state. Phải khớp với POST /runs. */
export function statsInputOf(
  player: Player,
  characterId: string,
  gear: readonly EquippedGear[],
): Required<Omit<StatsInput, "rootAffinity">> {
  const row = characterRow(player, characterId);
  return {
    realmLevel: row.realmLevel,
    buffs: player.buffs.filter(
      (b) => b.runsLeft > 0 && (b.characterId ?? characterId) === characterId,
    ),
    gear,
    techniques: wornTechniques(player.techniques, row.techniques),
    spiritRoot: row.spiritRoot?.elements ?? [],
    meta: player.meta,
    pets: carriedPets(player.pets, characterId, GAME_DATA),
    meridians: { characterId, opened: row.meridians },
    daoTam: { characterId, done: row.daoTam },
    daoSeeds: row.daoSeeds,
    characterId,
  };
}

/** Chỉ số lúc bắt đầu trận. Thiên phú cộng giống runModifiers và World. */
function valuesOf(s: PlayerRunStats, talent?: Character["talent"]): SheetValues {
  const m = { ...s.mods };
  if (talent?.kind === "stat") m[talent.stat] = (m[talent.stat] ?? 0) + talent.value;
  if (talent?.kind === "tank") m.maxHp = (m.maxHp ?? 0) + talent.hpPct;
  const hp = Math.round(s.maxHp * (1 + (m.maxHp ?? 0) / 100));
  return {
    hp,
    atk: s.atk,
    armor: r1(m.armor ?? 0),
    might: r1(s.damagePct + (m.might ?? 0)),
    dodge: s.dodge,
    crit: s.crit,
    regen: r1((m.regen ?? 0) + (talent?.kind === "regenPct" ? (hp * talent.pct) / 100 : 0)),
    critDmg: s.critDmg,
    lifesteal: r1(s.lifesteal + (talent?.kind === "bloodPact" ? talent.lifesteal : 0)),
    cooldown: r1(m.cooldown ?? 0),
    moveSpeed: r1(m.moveSpeed ?? 0),
    area: r1(m.area ?? 0),
    luck: r1(m.luck ?? 0),
    amount: r1(m.amount ?? 0),
    magnet: r1(m.magnet ?? 0),
    duration: r1(m.duration ?? 0),
    growth: r1(m.growth ?? 0),
  };
}

/**
 * Lực chiến: một số để so hai bộ đồ, chỉ dùng cho giao diện, không ảnh hưởng trận.
 * Sát thương kỳ vọng ×10 cộng sinh lực quy đổi, nhân phần lợi ích phụ.
 */
export function combatPower(v: SheetValues, s: PlayerRunStats): number {
  const crit = 1 + (Math.min(100, v.crit) / 100) * (v.critDmg / 100 - 1);
  const offense =
    (v.atk * Math.max(0, 1 + v.might / 100) * crit * (1 + v.amount * 0.15)) /
    (1 - Math.min(60, v.cooldown) / 100);
  const defense = ((v.hp + v.regen * 10) * (1 + v.armor / 50)) / (1 - Math.min(60, v.dodge) / 100);
  const utility =
    1 +
    (v.moveSpeed + v.area + v.lifesteal * 4 + v.luck / 2) / 200 +
    (v.duration + v.growth + v.magnet) / 500 +
    (s.extraSkills.length + s.startSkills.length + s.talents.length) * 0.1;
  return Math.round((offense * 10 + defense) * utility);
}

function finalOf(
  player: Player,
  characterId: string,
  gear: readonly EquippedGear[],
  data: GameData,
) {
  const stats = computeStats(statsInputOf(player, characterId, gear), data);
  const values = valuesOf(stats, data.characters.find((c) => c.id === characterId)?.talent);
  return { values, power: combatPower(values, stats) };
}

/** Bảng chỉ số một tu sĩ khi mặc `gear`, kèm từng nguồn góp bao nhiêu. */
export function characterSheet(
  player: Player,
  characterId: string,
  gear: readonly EquippedGear[],
  data: GameData,
): CharacterSheet {
  const full = statsInputOf(player, characterId, gear);
  const talent = data.characters.find((c) => c.id === characterId)?.talent;
  // Thêm dần từng nguồn rồi lấy chênh lệch, nên tổng các nguồn luôn đúng bằng kết quả cuối.
  let input: StatsInput = { realmLevel: full.realmLevel, buffs: [] };
  const steps: [SheetSource, Partial<StatsInput>][] = [
    ["realm", {}],
    ["gear", { gear: full.gear }],
    ["techniques", { techniques: full.techniques, spiritRoot: full.spiritRoot }],
    ["meridians", { meridians: full.meridians }],
    ["daoTam", { daoTam: full.daoTam }],
    ["meta", { meta: full.meta }],
    ["buffs", { buffs: full.buffs }],
    ["pets", { pets: full.pets }],
    ["tier", { characterId, rootAffinity: false }],
    ["root", { rootAffinity: true }],
  ];
  const sources: { source: SheetSource; values: SheetValues; power: number }[] = [];
  let prev: SheetValues | null = null;
  let prevPower = 0;
  const push = (source: SheetSource, next: SheetValues, nextPower: number) => {
    const before = prev;
    sources.push({
      source,
      values: Object.fromEntries(
        SHEET_STATS.map((k) => [k, r1(next[k] - (before?.[k] ?? 0))]),
      ) as Record<SheetStat, number>,
      power: nextPower - prevPower,
    });
    prev = next;
    prevPower = nextPower;
  };
  for (const [source, part] of steps) {
    input = { ...input, ...part };
    const stats = computeStats(input, data);
    const now = valuesOf(stats);
    push(source, now, combatPower(now, stats));
  }
  const { values, power } = finalOf(player, characterId, gear, data);
  if (talent) push("talent", values, power);
  return { values, sources, power };
}

/** Bộ đồ sau khi mặc `item`: món cũ cùng nhóm bị thay. */
export const gearWith = <T extends SheetItem>(worn: readonly T[], item: T): T[] => [
  ...worn.filter((g) => g.slot !== item.slot),
  item,
];

export const powerWith = (
  player: Player,
  characterId: string,
  gear: readonly EquippedGear[],
  data: GameData,
): number => finalOf(player, characterId, gear, data).power;

/** Các món nên mặc thêm để lực chiến cao nhất, xét từng nhóm; bỏ qua đồ tu sĩ khác đang mặc. */
export function bestUpgrades<T extends SheetItem>(
  player: Player,
  characterId: string,
  items: readonly T[],
  data: GameData,
): T[] {
  let worn = items.filter((i) => i.equippedBy === characterId);
  let power = powerWith(player, characterId, worn, data);
  const slots = new Set(items.map((i) => i.slot));
  // Đổi một món có thể làm món ở ô khác đáng giá hơn, nên xét lại tới khi không ô nào tốt lên nữa.
  // Lực chiến tăng sau mỗi lần đổi nên vòng này luôn dừng.
  for (let better = true; better;) {
    better = false;
    for (const slot of slots) {
      let best: T | null = null;
      for (const item of items) {
        if (item.slot !== slot || (item.equippedBy && item.equippedBy !== characterId)) continue;
        const p = powerWith(player, characterId, gearWith(worn, item), data);
        if (p > power) {
          power = p;
          best = item;
        }
      }
      if (best) {
        worn = gearWith(worn, best);
        better = true;
      }
    }
  }
  return worn.filter((i) => i.equippedBy !== characterId);
}
