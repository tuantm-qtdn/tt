import type { GameState } from "../contracts/player.ts";
import { GEAR_SETS } from "../data/gear-sets.ts";
import { GAME_DATA, type GameData } from "../data/index.ts";
import type { Character, GearSlot } from "../data/schema.ts";
import { legendaryById } from "../data/wardrobe.ts";
import { activeLegendary } from "./wardrobe.ts";
import { carriedPets } from "./pets.ts";
import { characterElement, characterRow } from "./characters.ts";
import { wornTechniques } from "./techniques.ts";
import { SET_FOUR, SET_TWO, setOf } from "./gear-sets.ts";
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
  | "legendary"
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
): Required<Omit<StatsInput, "rootAffinity" | "realmPower" | "element">> {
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
    legendary: activeLegendary(row.wardrobe),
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

/** Hiệu ứng bộ 4 món đáng chừng này lực chiến, đo bằng bot so với tăng thẳng công và sinh lực. */
const SET_FOUR_POWER = 0.08;
/** Vũ khí truyền thuyết cũng đo bằng bot như vậy. */
const LEGENDARY_POWER = 0.08;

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
    (s.startSkills.length + s.talents.length) * 0.1 +
    // Chiêu pháp bảo: Địa phẩm ngang một chiêu công pháp, phẩm thấp thì kém hơn.
    s.extraSkills.reduce(
      (sum, id) =>
        sum + 0.07 * (1 + (s.skillBoosts?.find((b) => b.id === id)?.damagePct ?? 0) / 100),
      0,
    );
  const sets = s.procs.filter((p) => GEAR_SETS.some((x) => x.id === p.techniqueId)).length;
  const legendary = s.procs.some((p) => legendaryById(p.techniqueId)) ? LEGENDARY_POWER : 0;
  return Math.round(
    (offense * 10 + defense) * utility * (1 + SET_FOUR_POWER * sets) * (1 + legendary),
  );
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
  const self = data.characters.find((c) => c.id === characterId);
  const talent = self?.talent;
  // Thêm dần từng nguồn rồi lấy chênh lệch, nên tổng các nguồn luôn đúng bằng kết quả cuối.
  let input: StatsInput = { realmLevel: full.realmLevel, buffs: [], realmPower: false };
  const steps: [SheetSource, Partial<StatsInput>][] = [
    ["realm", {}],
    ["gear", { gear: full.gear, ...(self ? { element: characterElement(self) } : {}) }],
    ["techniques", { techniques: full.techniques, spiritRoot: full.spiritRoot }],
    ["meridians", { meridians: full.meridians }],
    ["daoTam", { daoTam: full.daoTam }],
    ["meta", { meta: full.meta }],
    ["buffs", { buffs: full.buffs }],
    ["pets", { pets: full.pets }],
    ["legendary", { legendary: full.legendary }],
    ["tier", { characterId, rootAffinity: false }],
    ["root", { rootAffinity: true }],
    // Cảnh giới nhân vào tổng của mọi nguồn trên, gộp chung dòng với phần gốc ở đầu.
    ["realm", { realmPower: true }],
  ];
  const sources: { source: SheetSource; values: SheetValues; power: number }[] = [];
  let prev: SheetValues | null = null;
  let prevPower = 0;
  const push = (source: SheetSource, next: SheetValues, nextPower: number) => {
    const before = prev;
    const at = sources.findIndex((s) => s.source === source);
    const had = sources[at];
    const row = {
      source,
      values: Object.fromEntries(
        SHEET_STATS.map((k) => [k, r1(next[k] - (before?.[k] ?? 0) + (had?.values[k] ?? 0))]),
      ) as Record<SheetStat, number>,
      power: nextPower - prevPower + (had?.power ?? 0),
    };
    if (had) sources[at] = row;
    else sources.push(row);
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

/** Số món mỗi ô giữ lại khi dò các bộ, ngoài món tốt nhất của từng bộ. */
const SHORTLIST = 2;
/** Số cách ghép bộ hứa hẹn nhất được dò tiếp từng ô. */
const TRIES = 2;

/**
 * Cách mặc có điểm cao nhất tìm được, bắt đầu từ `worn`. Đổi từng ô thì không bao giờ thấy hiệu ứng
 * bộ (món thứ nhất của bộ chưa cho gì), nên thử thêm: mặc sẵn 2 hoặc 4 món tốt nhất của từng bộ và
 * từng cặp bộ, rồi đổi từng ô ở vài cách điểm cao nhất. Luôn dừng vì điểm chỉ tăng; gọi lại trên kết
 * quả thì trả đúng nó.
 */
export function bestLoadout<T extends { readonly slot: GearSlot; readonly templateId: string }>(
  worn: readonly T[],
  items: readonly T[],
  scoreOf: (gear: readonly T[]) => number,
  data: GameData,
): T[] {
  // Cùng một cách mặc được dò tới nhiều lần, mà tính điểm mới là phần tốn thời gian.
  const known = new Map<string, number>();
  const idOf = new Map([...worn, ...items].map((i, n) => [i, n]));
  const score = (gear: readonly T[]): number => {
    const key = gear
      .map((g) => idOf.get(g))
      .sort()
      .join();
    const s = known.get(key) ?? scoreOf(gear);
    known.set(key, s);
    return s;
  };
  const bySlot = new Map<GearSlot, T[]>();
  for (const i of items) bySlot.set(i.slot, [...(bySlot.get(i.slot) ?? []), i]);
  const swap = (gear: readonly T[], item: T): T[] => [
    ...gear.filter((g) => g.slot !== item.slot),
    item,
  ];

  const climb = (start: readonly T[], pool: ReadonlyMap<GearSlot, readonly T[]>) => {
    let gear = [...start];
    let best = score(gear);
    for (let better = true; better;) {
      better = false;
      for (const list of pool.values())
        for (const item of list) {
          if (gear.includes(item)) continue;
          const next = swap(gear, item);
          const s = score(next);
          if (s > best) {
            gear = next;
            best = s;
            better = true;
          }
        }
    }
    return { gear, best };
  };

  let top = climb(worn, bySlot);
  for (;;) {
    const from = top;
    // Xếp món trong từng ô theo điểm khi mặc thử vào cách tốt nhất hiện có.
    const short = new Map<GearSlot, T[]>();
    const pieces = new Map<string, { item: T; s: number }[]>();
    for (const [slot, list] of bySlot) {
      const ranked = list
        .map((item) => ({
          item,
          s: score(swap(from.gear, item)),
          set: setOf(item.templateId, data),
        }))
        .sort((a, b) => b.s - a.s);
      const seen = new Set<string>();
      const kept: T[] = [];
      ranked.forEach(({ item, s, set }, i) => {
        const first = set !== null && !seen.has(set.id);
        if (set && first) {
          seen.add(set.id);
          pieces.set(set.id, [...(pieces.get(set.id) ?? []), { item, s }]);
        }
        if (first || i < SHORTLIST) kept.push(item);
      });
      short.set(slot, kept);
    }
    const groups = [...pieces].flatMap(([id, list]) => {
      const best = list.sort((a, b) => b.s - a.s).map((x) => x.item);
      return [SET_TWO, SET_FOUR]
        .filter((n) => best.length >= n)
        .map((n) => ({ id, items: best.slice(0, n) }));
    });
    const starts = groups
      .flatMap((a) => [
        a.items,
        ...groups.filter((b) => b.id !== a.id).map((b) => [...a.items, ...b.items]),
      ])
      .map((list) => {
        const gear = list.reduce<T[]>((g, item) => swap(g, item), from.gear);
        return { gear, s: score(gear) };
      })
      .sort((a, b) => b.s - a.s);
    for (const t of starts.slice(0, TRIES)) {
      const got = climb(t.gear, short);
      if (got.best > top.best) top = got;
    }
    if (top === from) return from.gear;
    top = climb(top.gear, bySlot);
  }
}

/** Các món nên mặc thêm để lực chiến cao nhất, tính cả hiệu ứng bộ; bỏ qua đồ tu sĩ khác đang mặc. */
export function bestUpgrades<T extends SheetItem>(
  player: Player,
  characterId: string,
  items: readonly T[],
  data: GameData,
): T[] {
  const mine = items.filter((i) => !i.equippedBy || i.equippedBy === characterId);
  return bestLoadout(
    mine.filter((i) => i.equippedBy === characterId),
    mine,
    (gear) => powerWith(player, characterId, gear, data),
    data,
  ).filter((i) => i.equippedBy !== characterId);
}
