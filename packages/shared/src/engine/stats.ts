import type { RunPet } from "../contracts/pets.ts";
import { CHARACTER_TIERS } from "../data/characters.ts";
import type { GameData } from "../data/index.ts";
import { ARTIFACT_POWER } from "../data/artifact-arts.ts";
import type { QualityId } from "../data/qualities.ts";
import { realmPower } from "../data/realms.ts";
import type { ElementId, GearStat, RunStat } from "../data/schema.ts";
import { PETS } from "../data/pets.ts";
import { characterElement } from "./characters.ts";
import { rootDamagePct } from "./spirit-root.ts";
import { atQuality } from "./pets.ts";
import { meridianStats } from "./meridians.ts";
import { activeDaoSeeds } from "./dao-seeds.ts";
import { daoStats } from "./dao-tam.ts";
import { gearElementBonus, setEffects } from "./gear-sets.ts";
import { legendaryById } from "../data/wardrobe.ts";
import { metaEffects, type OwnedMeta } from "./meta.ts";
import {
  type EquippedTechnique,
  type ResolvedProc,
  type ResolvedSecret,
  type SkillBoost,
  techniqueEffects,
} from "./techniques.ts";

/** Chỉ số gốc đưa vào trận (POST /runs). Client không tự tính, chỉ dùng số này (mục 2.8). */
export interface PlayerRunStats {
  readonly maxHp: number;
  readonly atk: number;
  /** % sát thương cộng thêm (âm khi bị Tâm ma). */
  readonly damagePct: number;
  /** % bạo kích và % bạo thương. */
  readonly crit: number;
  readonly critDmg: number;
  /** % né đòn, tối đa 60 (mục 1.4). */
  readonly dodge: number;
  /** % sát thương gây ra hồi thành sinh lực. */
  readonly lifesteal: number;
  /** Cộng vào chỉ số trận giống tâm pháp bị động. */
  readonly mods: Partial<Record<RunStat, number>>;
  /** Chiêu của pháp bảo đang mặc, vào bảng lên cấp; sức theo phẩm nằm ở `skillBoosts`. */
  readonly extraSkills: readonly string[];
  /** Thiên phú Thần phẩm đang mặc. */
  readonly talents: readonly string[];
  /** Tâm pháp: % tu vi nhận sau trận (server dùng khi kết thúc trận). */
  readonly expPct: number;
  /** Công kích: % sát thương thêm cho thần thông theo hệ. */
  readonly elementDamage: Partial<Record<ElementId, number>>;
  /** Thần thông của công pháp chủ tu, có sẵn từ đầu trận với cấp theo mốc thành thục. */
  readonly startSkills: readonly { readonly id: string; readonly level: number }[];
  /** Hệ của tâm pháp: thần thông hệ này dễ gặp hơn khi lên cấp. */
  readonly favoredElement: ElementId | null;
  /** Thần thông của công pháp phụ tu, vào bảng lên cấp. */
  readonly poolSkills: readonly string[];
  /** Bí thuật đã lắp, có sẵn từ đầu trận. */
  readonly secrets: readonly ResolvedSecret[];
  /** Công pháp và hiệu ứng bộ 4 món, tự kích hoạt trong trận. */
  readonly procs: readonly ResolvedProc[];
  /** Nhánh đột phá của công pháp công kích và phẩm của pháp bảo, đổi riêng một chiêu. */
  readonly skillBoosts?: readonly SkillBoost[] | undefined;
  /** Linh mạch: thêm lượt làm mới, cấm trong trận. */
  readonly extraRerolls: number;
  readonly extraBanishes: number;
  /** Linh mạch: thêm lựa chọn mỗi lần lên cấp, số lần chọn miễn phí lúc vào trận. */
  readonly extraChoices: number;
  readonly startPicks: number;
  /** % sát thương thêm lên tinh anh và boss. */
  readonly bossDamage: number;
  /** % hồi thêm khi nhặt đan. */
  readonly healPct: number;
  /** Cương khí đỡ một đòn, hồi lại sau ngần này giây; 0 là không có. */
  readonly wardSec: number;
  /** Phần thưởng sau trận: % linh thạch, % Ngộ đạo, số thảo dược thêm. */
  readonly stonesPct: number;
  readonly insightPct: number;
  readonly extraHerbs: number;
  /** Đạo chủng có hiệu lực trong trận. */
  readonly daoSeeds: readonly string[];
  /** Linh sủng theo vào trận. */
  readonly pets: readonly RunPet[];
  /** Các hệ của linh căn, thức tỉnh giữa trận. */
  readonly spiritRoot?: readonly ElementId[] | undefined;
}

/** Một món đang mặc, đủ để tính chỉ số. */
export interface EquippedGear {
  readonly templateId: string;
  /** Phẩm của món, quyết định sức chiêu pháp bảo; thiếu thì coi là Phàm phẩm. */
  readonly quality?: QualityId;
  readonly enhanceLevel: number;
  readonly main: readonly { stat: GearStat; value: number }[];
  readonly affixes: readonly { stat: GearStat; value: number }[];
  readonly talent: string | null;
  readonly element?: ElementId | null;
}

export interface StatsInput {
  readonly realmLevel: number;
  /** Buff đang có hiệu lực cho trận này, vd { code: "tam-ma", value: -20 }. */
  readonly buffs: readonly { code: string; value: number }[];
  /** Đồ tu sĩ được chọn đang mặc. */
  readonly gear?: readonly EquippedGear[];
  /** Công pháp đang lắp và linh căn của tu sĩ (công pháp cùng hệ +20%, hợp hệ tu sĩ thì thêm sát thương). */
  readonly techniques?: readonly EquippedTechnique[];
  readonly spiritRoot?: readonly ElementId[];
  /** false: bỏ phần linh căn hợp hay xung hệ, để bảng chỉ số tách riêng nguồn này. */
  readonly rootAffinity?: boolean;
  /** false: bỏ phần cảnh giới nhân vào chỉ số cuối, để bảng chỉ số tách riêng nguồn này. */
  readonly realmPower?: boolean;
  /** Hệ của tu sĩ khi chưa đưa `characterId`; bảng chỉ số dùng để tách phần của trang bị. */
  readonly element?: ElementId;
  /** Nút Linh mạch đã mua. */
  readonly meta?: readonly OwnedMeta[];
  /** Tu sĩ vào trận, để cộng sức mạnh theo bậc. */
  readonly characterId?: string;
  /** Kinh mạch đồ của tu sĩ vào trận: các huyệt đã mở. */
  readonly meridians?: { readonly characterId: string; readonly opened: readonly string[] };
  /** Thử thách Đạo tâm đã xong của tu sĩ vào trận: bonus nhỏ vĩnh viễn. */
  readonly daoTam?: { readonly characterId: string; readonly done: readonly string[] };
  /** Đạo chủng đã chọn. */
  readonly daoSeeds?: readonly string[];
  /** Linh sủng mang theo (carriedPets). */
  readonly pets?: readonly RunPet[];
  /** Vũ khí truyền thuyết đang đeo (activeLegendary). */
  readonly legendary?: string | null;
}

/** Buff không phải đan cộng vào chỉ số nào. Buff đan tra trong đan phương. */
const BUFF_STAT: Readonly<Record<string, "damagePct">> = { "tam-ma": "damagePct" };

/** Chỉ số chính tăng 6% mỗi cấp cường hóa (mục 1.5). */
export const ENHANCE_MAIN_PER_LEVEL = 0.06;
/** Thủ trên đồ đổi ra giáp trong trận (xem damageAfterArmor). */
export const DEF_TO_ARMOR = 0.2;
export const MAX_DODGE = 45;
/** Trần chỉ số cộng từ ngoài trận, để bị động trong trận vẫn còn đáng chọn và yêu thú vẫn đuổi kịp. */
export const GEAR_CAPS = {
  moveSpeed: 40,
  area: 80,
  cooldown: 30,
  magnet: 200,
  growth: 80,
  duration: 80,
  amount: 4,
} as const satisfies Partial<Record<RunStat, number>>;

/**
 * Sát thương còn lại sau giáp: giáp bằng đòn đánh thì giảm một nửa. Tính theo tỉ lệ nên giáp có ích
 * như nhau ở mọi giới, không bao giờ làm đòn đánh về 0.
 */
export const damageAfterArmor = (damage: number, armor: number): number =>
  damage <= 0 ? 0 : (damage * damage) / (damage + Math.max(0, armor));

/** Chỉ số trang bị nào cộng thẳng vào chỉ số trận nào. */
const GEAR_TO_RUN: Partial<Record<GearStat, RunStat>> = {
  spd: "moveSpeed",
  luck: "luck",
  area: "area",
  cooldown: "cooldown",
  amount: "amount",
  magnet: "magnet",
  regen: "regen",
  growth: "growth",
  duration: "duration",
};

/**
 * Hàm duy nhất tính chỉ số cuối (mục 1.4): gốc theo cảnh giới, cộng phẳng từ trang bị, nhân
 * tổng % bonus và cảnh giới, rồi buff. Công pháp cộng phẳng như trang bị.
 */
export function computeStats(input: StatsInput, data: GameData): PlayerRunStats {
  const realm = data.realms[input.realmLevel];
  if (!realm) throw new RangeError(`không có cảnh giới ${input.realmLevel}`);
  const p = data.runRules.player;

  const sum: Partial<Record<GearStat, number>> = {};
  const add = (stat: GearStat, v: number) => (sum[stat] = (sum[stat] ?? 0) + v);
  const extraSkills: string[] = [];
  const relicBoosts: SkillBoost[] = [];
  const talents: string[] = [];
  for (const g of input.gear ?? []) {
    const mult = 1 + ENHANCE_MAIN_PER_LEVEL * g.enhanceLevel;
    for (const m of g.main) add(m.stat, m.value * mult);
    for (const a of g.affixes) add(a.stat, a.value);
    const tpl = data.gearTemplates.find((t) => t.id === g.templateId);
    if (tpl?.skill && !extraSkills.includes(tpl.skill)) {
      extraSkills.push(tpl.skill);
      const damagePct = ARTIFACT_POWER[g.quality ?? "pham"];
      if (damagePct > 0)
        relicBoosts.push({ id: tpl.skill, areaPct: 0, amount: 0, damagePct, bossPct: 0 });
    }
    if (g.talent) talents.push(g.talent);
  }
  if (input.meridians)
    for (const [k, v] of Object.entries(
      meridianStats(input.meridians.characterId, input.meridians.opened, data),
    ) as [GearStat, number][])
      add(k, v);
  if (input.daoTam)
    for (const [k, v] of Object.entries(
      daoStats(input.daoTam.characterId, input.daoTam.done, data),
    ) as [GearStat, number][])
      add(k, v);
  const meta = metaEffects(input.meta ?? [], data);
  for (const [k, v] of Object.entries(meta.stats) as [GearStat, number][]) add(k, v);
  const tech = techniqueEffects(input.techniques ?? [], input.spiritRoot ?? [], data);
  for (const [k, v] of Object.entries(tech.stats) as [GearStat, number][]) add(k, v);

  for (const id of talents) {
    const e = data.godTalents.find((t) => t.id === id)?.effect;
    if (e?.kind === "stat") add(e.stat, e.value);
  }

  // Buff đan (mục 1.7): mã buff là mã đan phương.
  for (const b of input.buffs) {
    const e = data.recipes.find((r) => r.id === b.code)?.effect;
    if (e?.kind === "buff") add(e.stat, b.value);
  }

  // Linh sủng: tài vận, cương khí, hồi chiêu và săn boss cộng vào chỉ số, các tài khác chạy trong trận.
  let petStones = 0;
  let petHunter = 0;
  const wards = meta.wardSec > 0 ? [meta.wardSec] : [];
  for (const x of input.pets ?? []) {
    const t = PETS.find((d) => d.id === x.id)?.talent;
    if (t?.kind === "fortune") {
      add("growth", atQuality(t.growth, x.quality));
      petStones += atQuality(t.stones, x.quality);
    } else if (t?.kind === "haste") add("cooldown", atQuality(t.pct, x.quality));
    else if (t?.kind === "hunter") petHunter += atQuality(t.pct, x.quality);
    else if (t?.kind === "ward") wards.push(atQuality(t.everySec, x.quality));
  }

  const mods: Partial<Record<RunStat, number>> = {};
  for (const [g, r] of Object.entries(GEAR_TO_RUN) as [GearStat, RunStat][]) {
    const v = sum[g];
    if (v) mods[r] = (mods[r] ?? 0) + v;
  }
  for (const [k, cap] of Object.entries(GEAR_CAPS) as [RunStat, number][])
    if ((mods[k] ?? 0) > cap) mods[k] = cap;
  const stage = input.realmPower === false ? 1 : realmPower(input.realmLevel);
  if (mods.regen) mods.regen = Math.round(mods.regen * stage * 100) / 100;
  // Hiệu ứng bộ nhân vào chỉ số cuối, sau mọi nguồn cộng.
  const sets = setEffects(input.gear ?? [], data);
  const boost = (k: keyof typeof sets.boost) => 1 + sets.boost[k] / 100;
  if (sum.def) mods.armor = Math.round(sum.def * DEF_TO_ARMOR * boost("armor") * stage * 10) / 10;

  // Đạo chủng: phần chạy trong trận thì trận tự đọc từ mã, ở đây chỉ cộng phần thuộc chỉ số.
  const seeds = activeDaoSeeds(input.daoSeeds ?? [], input.realmLevel, data);
  const dao = { rerolls: 0, banishes: 0, choices: 0, startPicks: 0, stonesPct: 0, herbs: 0 };
  for (const { effect: e } of seeds) {
    if (e.kind === "tools") {
      dao.rerolls += e.rerolls;
      dao.banishes += e.banishes;
    } else if (e.kind === "choices") dao.choices += e.extra;
    else if (e.kind === "startPicks") dao.startPicks += e.picks;
    else if (e.kind === "loot") {
      dao.stonesPct += e.stonesPct;
      dao.herbs += e.herbs;
    }
  }

  let damagePct = sum.might ?? 0;
  for (const b of input.buffs) if (BUFF_STAT[b.code] === "damagePct") damagePct += b.value;

  const r1 = (v: number) => Math.round(v * 10) / 10;
  const character = data.characters.find((c) => c.id === input.characterId);
  const power = 1 + (character ? CHARACTER_TIERS[character.tier].power : 0) / 100;
  const own = character ? characterElement(character, data.activeSkills) : input.element;
  const sameElement = 1 + gearElementBonus(input.gear ?? [], own).atkPct / 100;
  const legendary = input.legendary ? legendaryById(input.legendary) : undefined;
  // Nhân vào công chứ không cộng vào damagePct, để +10% luôn đúng là +10% dù đồ cộng bao nhiêu.
  const root =
    character && input.rootAffinity !== false
      ? 1 +
        rootDamagePct(input.spiritRoot ?? [], characterElement(character, data.activeSkills)) / 100
      : 1;
  return {
    maxHp: Math.round(
      (p.baseHp * realm.statMultiplier + (sum.hp ?? 0)) *
        (1 + (sum.hpPct ?? 0) / 100) *
        power *
        boost("hp") *
        stage,
    ),
    atk: r1(
      (p.baseAtk * realm.statMultiplier + (sum.atk ?? 0)) *
        power *
        root *
        sameElement *
        boost("atk") *
        stage,
    ),
    damagePct: r1(damagePct),
    crit: r1(Math.min(100, p.baseCrit + (sum.crit ?? 0))),
    critDmg: r1((p.baseCritDmg + (sum.critDmg ?? 0)) * boost("critDmg")),
    dodge: r1(Math.min(MAX_DODGE, sum.dodge ?? 0)),
    lifesteal: r1(sum.lifesteal ?? 0),
    mods,
    extraSkills,
    talents,
    expPct: tech.expPct + meta.expPct,
    elementDamage: addElements(tech.elementDamage, meta.elementDamage),
    startSkills: tech.startSkills,
    favoredElement: tech.favoredElement,
    poolSkills: tech.poolSkills.filter((id) => !extraSkills.includes(id)),
    secrets:
      meta.revivePct > 0
        ? [...tech.secrets, { kind: "revive", hpPct: meta.revivePct }]
        : tech.secrets,
    procs: [
      ...tech.procs,
      ...sets.procs,
      ...(legendary
        ? [{ ...legendary.proc, techniqueId: legendary.id, element: own ?? ("kim" as const) }]
        : []),
    ],
    skillBoosts: [...tech.skillBoosts, ...relicBoosts],
    extraRerolls: meta.rerolls + dao.rerolls,
    extraBanishes: meta.banishes + dao.banishes,
    extraChoices: meta.choices + dao.choices,
    startPicks: meta.startPicks + dao.startPicks,
    bossDamage: meta.bossDamage + petHunter,
    healPct: meta.healPct,
    // Có cả Linh mạch lẫn linh sủng thì lấy nguồn tụ lại nhanh hơn.
    wardSec: wards.length > 0 ? Math.min(...wards) : 0,
    stonesPct: meta.stonesPct + dao.stonesPct + petStones,
    insightPct: meta.insightPct,
    extraHerbs: meta.extraHerbs + dao.herbs,
    daoSeeds: seeds.map((s) => s.id),
    pets: input.pets ?? [],
    spiritRoot: input.spiritRoot ?? [],
  };
}

function addElements(
  a: Partial<Record<ElementId, number>>,
  b: Partial<Record<ElementId, number>>,
): Partial<Record<ElementId, number>> {
  const out = { ...a };
  for (const [k, v] of Object.entries(b) as [ElementId, number][])
    out[k] = Math.round(((out[k] ?? 0) + v) * 100) / 100;
  return out;
}

/** Chiêu có sẵn lúc vào trận: của tu sĩ và của công pháp chính; trùng nhau thì giữ cấp cao nhất. */
export function startingSkills(
  characterSkill: string,
  stats: Pick<PlayerRunStats, "startSkills">,
): { id: string; level: number }[] {
  const out: { id: string; level: number }[] = [{ id: characterSkill, level: 1 }];
  for (const s of stats.startSkills) {
    const have = out.find((x) => x.id === s.id);
    if (have) have.level = Math.max(have.level, s.level);
    else out.push({ id: s.id, level: s.level });
  }
  return out;
}
