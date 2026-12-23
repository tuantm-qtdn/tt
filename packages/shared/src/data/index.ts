import { BOSSES } from "./bosses.ts";
import { CHARACTERS } from "./characters.ts";
import { FUSIONS } from "./fusions.ts";
import { MONSTERS } from "./monsters.ts";
import { REALMS } from "./realms.ts";
import { RUN_RULES } from "./run-rules.ts";
import {
  ActiveSkill,
  Boss,
  Character,
  Fusion,
  Monster,
  PassiveSkill,
  Realm,
  RunRules,
  SkillStats,
  Zone,
} from "./schema.ts";
import { ACTIVE_SKILLS, PASSIVE_SKILLS } from "./skills.ts";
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
    const s = skills.get(c.startSkill);
    if (!s) errors.push(`${c.id}: không có thần thông khởi đầu "${c.startSkill}"`);
    else if (s.evolved)
      errors.push(`${c.id}: thần thông khởi đầu không được là thần thông dung hợp`);
    if (c.unlock.kind === "realm" && !data.realms[c.unlock.level])
      errors.push(`${c.id}: mở khóa ở cảnh giới ${c.unlock.level} không có`);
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
  return errors;
}

export * from "./bosses.ts";
export * from "./characters.ts";
export * from "./elements.ts";
export * from "./fusions.ts";
export * from "./monsters.ts";
export * from "./qualities.ts";
export * from "./realms.ts";
export * from "./run-rules.ts";
export * from "./schema.ts";
export * from "./skills.ts";
export * from "./zones.ts";
