import { BOSSES } from "./bosses.ts";
import { CHARACTERS } from "./characters.ts";
import { GEAR_SETS } from "./gear-sets.ts";
import { AFFIXES, GEAR_SLOTS, GEAR_TEMPLATES, GOD_TALENTS } from "./equipment.ts";
import { FUSIONS } from "./fusions.ts";
import { MONSTERS } from "./monsters.ts";
import { BREAKTHROUGH_PILLS, REALMS } from "./realms.ts";
import { RUN_RULES } from "./run-rules.ts";
import {
  ActiveSkill,
  Affix,
  Boss,
  Character,
  Fusion,
  GearSet,
  GearTemplate,
  GodTalent,
  Monster,
  Technique,
  Herb,
  Recipe,
  MetaNode,
  MeridianTree,
  DaoChallenge,
  MasteryRules,
  PassiveSkill,
  Realm,
  RunRules,
  SkillStats,
  Zone,
} from "./schema.ts";
import { ACTIVE_SKILLS, PASSIVE_SKILLS } from "./skills.ts";
import { TECHNIQUES } from "./techniques.ts";
import { HERBS, RECIPE_FIND, RECIPES } from "./alchemy.ts";
import { META_NODES } from "./meta.ts";
import { MASTERY_RULES, MERIDIAN_TREES } from "./meridians.ts";
import { DAO_TAM } from "./dao-tam.ts";
import { DAO_PATHS, DAO_SEEDS, DaoSeed } from "./dao-seeds.ts";
import { ZONES } from "./zones.ts";
import { skillStatsAt } from "../engine/skill-stats.ts";
import { FX_MANIFEST } from "./fx-manifest.ts";
import { z } from "zod";

export const GameData = z.object({
  activeSkills: z.array(ActiveSkill),
  passiveSkills: z.array(PassiveSkill),
  fusions: z.array(Fusion),
  monsters: z.array(Monster),
  zones: z.array(Zone),
  characters: z.array(Character),
  bosses: z.array(Boss),
  realms: z.array(Realm),
  gearTemplates: z.array(GearTemplate),
  gearSets: z.array(GearSet),
  affixes: z.array(Affix),
  godTalents: z.array(GodTalent),
  techniques: z.array(Technique),
  herbs: z.array(Herb),
  recipes: z.array(Recipe),
  metaNodes: z.array(MetaNode),
  meridianTrees: z.array(MeridianTree),
  daoTam: z.array(DaoChallenge),
  daoSeeds: z.array(DaoSeed),
  masteryRules: MasteryRules,
  runRules: RunRules,
});
export type GameData = z.infer<typeof GameData>;

/** Toàn bộ dữ liệu trận. Engine nhận object này làm tham số, không import thẳng từng file. */
export const GAME_DATA: GameData = {
  activeSkills: [...ACTIVE_SKILLS],
  passiveSkills: [...PASSIVE_SKILLS],
  fusions: [...FUSIONS],
  monsters: [...MONSTERS],
  zones: [...ZONES],
  characters: [...CHARACTERS],
  bosses: [...BOSSES],
  realms: [...REALMS],
  gearTemplates: [...GEAR_TEMPLATES],
  gearSets: [...GEAR_SETS],
  affixes: [...AFFIXES],
  godTalents: [...GOD_TALENTS],
  techniques: [...TECHNIQUES],
  herbs: [...HERBS],
  recipes: [...RECIPES],
  metaNodes: [...META_NODES],
  meridianTrees: [...MERIDIAN_TREES],
  daoTam: [...DAO_TAM],
  daoSeeds: [...DAO_SEEDS],
  masteryRules: MASTERY_RULES,
  runRules: RUN_RULES,
};

/**
 * Kiểm tra những gì Zod không tự thấy: id trùng, tham chiếu tới id không tồn tại,
 * đợt sinh yêu thú hở hoặc chồng nhau. Trả về danh sách lỗi, rỗng là hợp lệ.
 */
export function checkGameData(data: GameData): string[] {
  const errors: string[] = [];
  const parsed = GameData.safeParse(data);
  if (!parsed.success) {
    for (const issue of parsed.error.issues)
      errors.push(`${issue.path.join(".")}: ${issue.message}`);
    return errors;
  }

  const unique = (label: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) errors.push(`${label}: id trùng "${id}"`);
      seen.add(id);
    }
    return seen;
  };
  const skills = new Map(data.activeSkills.map((s) => [s.id, s]));
  unique(
    "activeSkills",
    data.activeSkills.map((s) => s.id),
  );
  const passives = unique(
    "passiveSkills",
    data.passiveSkills.map((s) => s.id),
  );
  const monsters = new Map(data.monsters.map((m) => [m.id, m]));
  unique(
    "monsters",
    data.monsters.map((m) => m.id),
  );
  unique(
    "zones",
    data.zones.map((z) => z.id),
  );
  unique(
    "characters",
    data.characters.map((c) => c.id),
  );
  unique(
    "fusions",
    data.fusions.map((f) => f.id),
  );

  unique(
    "daoSeeds",
    data.daoSeeds.map((s) => s.id),
  );
  const gates = data.realms.filter((r) => r.breakthrough).map((r) => r.major);
  for (const s of data.daoSeeds)
    if (!gates.includes(s.major)) errors.push(`daoSeed ${s.id}: không có đột phá "${s.major}"`);
  for (const major of gates)
    for (const p of DAO_PATHS)
      if (data.daoSeeds.filter((s) => s.major === major && s.path === p.id).length !== 1)
        errors.push(`daoSeeds ${major}: cần đúng một lựa chọn ${p.name}`);

  unique(
    "techniques",
    data.techniques.map((t) => t.id),
  );
  const herbIds = unique(
    "herbs",
    data.herbs.map((h) => h.id),
  );
  unique(
    "recipes",
    data.recipes.map((r) => r.id),
  );
  for (const r of data.recipes) {
    for (const h of r.herbs)
      if (!herbIds.has(h.herb)) errors.push(`${r.id}: không có thảo dược "${h.herb}"`);
    if (new Set(r.herbs.map((h) => h.herb)).size !== r.herbs.length)
      errors.push(`${r.id}: thảo dược lặp`);
    const isPill = BREAKTHROUGH_PILLS.some((p) => p.id === r.id);
    if (isPill !== (r.effect.kind === "breakthrough"))
      errors.push(`${r.id}: đan đột phá phải trùng mã trong BREAKTHROUGH_PILLS`);
  }
  for (const id of Object.keys(RECIPE_FIND)) {
    const kind = data.recipes.find((r) => r.id === id)?.effect.kind;
    if (!kind || kind === "breakthrough" || kind === "cleanse")
      errors.push(`${id}: đan phương này không được bắt phải tìm`);
  }
  for (const p of BREAKTHROUGH_PILLS)
    if (!data.recipes.some((r) => r.id === p.id)) errors.push(`${p.id}: chưa có đan phương`);
  const metaIds = unique(
    "metaNodes",
    data.metaNodes.map((m) => m.id),
  );
  for (const m of data.metaNodes)
    for (const r of [...m.requires, ...(m.anyOf ?? [])])
      if (!metaIds.has(r)) errors.push(`${m.id}: không có nút trước "${r}"`);
  if (data.metaNodes.filter((m) => m.requires.length === 0).length !== 1)
    errors.push("Linh mạch phải có đúng một nút gốc");
  for (const c of data.characters) {
    const t = data.meridianTrees.find((m) => m.characterId === c.id);
    if (!t) {
      errors.push(`${c.id}: thiếu Kinh mạch đồ`);
      continue;
    }
    if (t.nodes.length < 36) errors.push(`${c.id}: Kinh mạch đồ cần ít nhất 36 huyệt`);
    const ids = unique(
      `meridians ${c.id}`,
      t.nodes.map((n) => n.id),
    );
    for (const n of t.nodes)
      for (const r of n.requires)
        if (!ids.has(r)) errors.push(`${c.id}/${n.id}: không có huyệt trước "${r}"`);
  }
  const techniqueSkills = new Set<string>();
  for (const t of data.techniques) {
    if (t.skill) {
      const sk = skills.get(t.skill);
      if (!sk) errors.push(`${t.id}: không có thần thông "${t.skill}"`);
      else if (!sk.technique) errors.push(`${t.id}: "${t.skill}" phải có technique = true`);
      else if (sk.element !== t.element || sk.aspect !== t.aspect)
        errors.push(`${t.id}: "${t.skill}" khác hệ công pháp`);
      techniqueSkills.add(t.skill);
    }
    if (t.secret?.kind === "passive" && !passives.has(t.secret.passive))
      errors.push(`${t.id}: không có bị động "${t.secret.passive}"`);
  }
  for (const s of data.activeSkills)
    if (s.technique && !techniqueSkills.has(s.id))
      errors.push(`${s.id}: thần thông công pháp không thuộc công pháp nào`);

  const fusedFrom = new Set<string>();
  const results = new Set<string>();
  for (const f of data.fusions) {
    const base = skills.get(f.skill);
    const result = skills.get(f.result);
    if (!base) errors.push(`fusion ${f.id}: không có thần thông "${f.skill}"`);
    else if (base.evolved) errors.push(`fusion ${f.id}: "${f.skill}" đã là thần thông dung hợp`);
    if (!passives.has(f.passive)) errors.push(`fusion ${f.id}: không có bị động "${f.passive}"`);
    if (!result) errors.push(`fusion ${f.id}: không có kết quả "${f.result}"`);
    else if (!result.evolved)
      errors.push(`fusion ${f.id}: kết quả "${f.result}" phải có evolved = true`);
    if (base?.artifact) errors.push(`fusion ${f.id}: chiêu pháp bảo "${f.skill}" không hợp kích`);
    if (base?.innate) errors.push(`fusion ${f.id}: chiêu tu sĩ "${f.skill}" không hợp kích`);
    if (fusedFrom.has(f.skill)) errors.push(`fusion ${f.id}: "${f.skill}" có hai công thức`);
    if (results.has(f.result))
      errors.push(`fusion ${f.id}: "${f.result}" là kết quả của hai công thức`);
    fusedFrom.add(f.skill);
    results.add(f.result);
  }
  const fxKeys = new Set(FX_MANIFEST.map((f) => f.key));
  for (const s of data.activeSkills) {
    if (s.fx !== null && !fxKeys.has(s.fx))
      errors.push(`${s.id}: hiệu ứng "${s.fx}" không có trong FX_MANIFEST`);
    for (let lv = 1; lv <= s.upgrades.length + 1; lv++) {
      const r = SkillStats.safeParse(skillStatsAt(s, lv));
      if (!r.success) {
        for (const issue of r.error.issues)
          errors.push(`${s.id} cấp ${lv}: ${issue.path.join(".")} ${issue.message}`);
      }
    }
    if (s.evolved && !results.has(s.id))
      errors.push(`${s.id}: thần thông dung hợp không có công thức nào tạo ra`);
  }

  for (const z of data.zones) {
    let cursor = 0;
    for (const w of [...z.waves].sort((a, b) => a.fromSec - b.fromSec)) {
      if (w.fromSec !== cursor)
        errors.push(`${z.id}: đợt sinh bắt đầu ở ${w.fromSec}s, cần ${cursor}s`);
      if (w.toSec <= w.fromSec)
        errors.push(`${z.id}: đợt ${w.fromSec}s có toSec không lớn hơn fromSec`);
      cursor = w.toSec;
      for (const m of w.monsters) {
        const mon = monsters.get(m.id);
        if (!mon) errors.push(`${z.id}: đợt ${w.fromSec}s dùng yêu thú không có "${m.id}"`);
        else if (mon.tier !== "normal")
          errors.push(`${z.id}: đợt ${w.fromSec}s chỉ được dùng yêu thú thường`);
      }
    }
    if (cursor !== z.durationSec)
      errors.push(`${z.id}: đợt sinh kết thúc ở ${cursor}s, cần ${z.durationSec}s`);
    for (const e of z.elites) {
      if (monsters.get(e.id)?.tier !== "elite")
        errors.push(`${z.id}: "${e.id}" không phải tinh anh`);
      if (e.atSec > z.durationSec) errors.push(`${z.id}: tinh anh ở ${e.atSec}s quá thời lượng`);
    }
    if (monsters.get(z.boss.id)?.tier !== "boss")
      errors.push(`${z.id}: "${z.boss.id}" không phải boss`);
    if (z.boss.atSec !== z.durationSec) errors.push(`${z.id}: boss phải ra lúc hết giờ`);
  }

  for (const b of data.bosses) {
    if (monsters.get(b.id)?.tier !== "boss")
      errors.push(`boss ${b.id}: không phải yêu thú tier boss`);
    let prev = Infinity;
    for (const ph of b.phases) {
      if (ph.hpBelow >= prev) errors.push(`boss ${b.id}: hpBelow các pha phải giảm dần`);
      prev = ph.hpBelow;
      for (const a of ph.attacks) {
        if (a.kind === "summon" && monsters.get(a.monster)?.tier !== "normal") {
          errors.push(`boss ${b.id}: gọi "${a.monster}" không phải yêu thú thường`);
        }
      }
    }
    if (b.phases[0]?.hpBelow !== 1) errors.push(`boss ${b.id}: pha đầu phải có hpBelow = 1`);
  }

  for (const c of data.characters) {
    const u = c.unlock;
    if (u.kind === "zoneCleared" && !data.zones.some((z) => z.id === u.zoneId))
      errors.push(`${c.id}: điều kiện mở khóa trỏ tới giới không có`);
  }
  unique(
    "daoTam",
    data.daoTam.map((d) => d.id),
  );
  for (const c of data.characters)
    if (data.daoTam.filter((d) => d.characterId === c.id).length !== 5)
      errors.push(`${c.id}: Đạo tâm cần đúng 5 thử thách`);
  for (const d of data.daoTam) {
    const g = d.goal;
    if (
      (g.kind === "clear" || g.kind === "clearNoHeal") &&
      !data.zones.some((z) => z.id === g.zoneId)
    )
      errors.push(`${d.id}: không có giới "${g.zoneId}"`);
  }
  for (const z of data.zones) {
    const m = z.mechanic;
    if (m?.kind === "tide" && m.minRadius >= m.maxRadius)
      errors.push(`${z.id}: thủy triều minRadius phải nhỏ hơn maxRadius`);
  }
  for (const c of data.characters) {
    const s = skills.get(c.startSkill);
    if (!s) errors.push(`${c.id}: không có thần thông khởi đầu "${c.startSkill}"`);
    else if (s.evolved)
      errors.push(`${c.id}: thần thông khởi đầu không được là thần thông dung hợp`);
    else if (!s.innate) errors.push(`${c.id}: "${c.startSkill}" phải có innate = true`);
    for (const u of [c.unlock, ...(c.unlockAlso ?? [])]) {
      if (u.kind === "realm" && !data.realms[u.level])
        errors.push(`${c.id}: mở khóa ở cảnh giới ${u.level} không có`);
      if (u.kind === "zoneCleared" && !data.zones.some((z) => z.id === u.zoneId))
        errors.push(`${c.id}: mở khóa ở giới "${u.zoneId}" không có`);
    }
  }

  data.realms.forEach((r, i) => {
    if (r.level !== i) errors.push(`realm ${r.name}: level ${r.level} phải bằng vị trí ${i}`);
    const last = i === data.realms.length - 1;
    if (last !== (r.expToNext === 0)) errors.push(`realm ${r.name}: chỉ bậc cuối có expToNext = 0`);
    const prev = data.realms[i - 1];
    if (prev && r.statMultiplier < prev.statMultiplier)
      errors.push(`realm ${r.name}: statMultiplier không được giảm`);
    const newMajor = prev !== undefined && prev.major !== r.major;
    if (newMajor !== (r.breakthrough !== null))
      errors.push(`realm ${r.name}: chỉ bậc đầu của đại cảnh giới mới cần đột phá`);
  });

  unique(
    "gear",
    data.gearTemplates.map((g) => g.id),
  );
  unique(
    "affix",
    data.affixes.map((x) => x.id),
  );
  unique(
    "talent",
    data.godTalents.map((x) => x.id),
  );
  for (const slot of GEAR_SLOTS) {
    const list = data.gearTemplates.filter((g) => g.slot === slot.id);
    const loose = list.filter((g) => !g.set).length;
    if (loose < 3) errors.push(`nhóm ${slot.id}: cần ít nhất 3 mẫu, có ${loose}`);
    for (const g of list) {
      const stats = g.main.map((m) => m.stat).join(",");
      if (stats !== slot.main.join(","))
        errors.push(`${g.id}: chỉ số chính "${stats}" phải là "${slot.main.join(",")}"`);
      if ((slot.id === "artifact") !== (g.skill !== undefined))
        errors.push(`${g.id}: chỉ pháp bảo mới có thần thông riêng`);
      if (g.skill) {
        const s = skills.get(g.skill);
        if (!s) errors.push(`${g.id}: không có thần thông "${g.skill}"`);
        else if (!s.artifact) errors.push(`${g.id}: "${g.skill}" phải có artifact = true`);
      }
    }
  }
  const setIds = unique(
    "gearSets",
    data.gearSets.map((x) => x.id),
  );
  for (const g of data.gearTemplates)
    if (g.set && !setIds.has(g.set)) errors.push(`${g.id}: không có bộ "${g.set}"`);
  for (const x of data.gearSets) {
    const slots = data.gearTemplates.filter((g) => g.set === x.id).map((g) => g.slot);
    if (slots.length !== 4 || new Set(slots).size !== 4)
      errors.push(`bộ ${x.id}: cần đúng bốn món ở bốn ô khác nhau`);
    for (const z of x.zones)
      if (!data.zones.some((d) => d.id === z)) errors.push(`bộ ${x.id}: không có giới "${z}"`);
  }
  for (const z of data.zones) {
    const n = data.gearSets.filter((x) => x.zones.includes(z.id)).length;
    if (n !== 1) errors.push(`giới ${z.id}: phải rơi đúng một bộ trang bị, có ${n}`);
  }
  for (const x of data.affixes) {
    if (x.min > x.max) errors.push(`affix ${x.id}: min lớn hơn max`);
  }
  const statsPerSlot = new Map(GEAR_SLOTS.map((sl) => [sl.id, new Set<string>()]));
  for (const x of data.affixes)
    for (const sl of x.slots ?? GEAR_SLOTS.map((g) => g.id)) statsPerSlot.get(sl)?.add(x.stat);
  // Thần phẩm cần 5 affix khác chỉ số trên mọi nhóm.
  for (const [sl, set] of statsPerSlot)
    if (set.size < 5) errors.push(`nhóm ${sl}: chỉ có ${set.size} loại affix, cần ít nhất 5`);
  for (const sl of GEAR_SLOTS) {
    const n = data.godTalents.filter((x) => !x.slots || x.slots.includes(sl.id)).length;
    if (n === 0) errors.push(`nhóm ${sl.id}: không có thiên phú Thần phẩm nào`);
  }
  return errors;
}

export * from "./boss-moves.ts";
export * from "./bosses.ts";
export * from "./characters.ts";
export * from "./elements.ts";
export * from "./equipment.ts";
export * from "./fusions.ts";
export * from "./gear-sets.ts";
export * from "./monsters.ts";
export * from "./qualities.ts";
export * from "./realms.ts";
export * from "./run-rules.ts";
export * from "./schema.ts";
export * from "./techniques.ts";
export * from "./technique-breaks.ts";
export * from "./alchemy.ts";
export * from "./meta.ts";
export * from "./meridians.ts";
export * from "./dao-tam.ts";
export * from "./dao-seeds.ts";
export * from "./skills.ts";
export * from "./zones.ts";
