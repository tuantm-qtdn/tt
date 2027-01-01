/**
 * Đo sức từng thần thông: `pnpm --filter @tt/web do-chieu [mã...]`. Thêm `--do` để dò hệ số nhân vào
 * `damage` cho chiêu công pháp về đúng mức mạnh của quyển, chiêu tu sĩ và pháp bảo về mức "manh". Mỗi chiêu đánh một mình ở cấp tối đa, tu sĩ đi vòng
 * tròn và không chết; số quái còn sống trung bình càng ít thì chiêu càng mạnh.
 */
import { spawn } from "node:child_process";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import {
  GAME_DATA,
  type GameData,
  maxLevelOf,
  skillStatsAt,
  type TechniqueGrade,
} from "@tt/shared";
import { World } from "../../src/game/sim/world.ts";

const DT = GAME_DATA.runRules.fixedStep;
const FROM_SEC = 240;
const TO_SEC = 480;
const SEEDS = [1, 2];

/** Số quái còn sống mong đợi của mỗi mức; "bình thường" là trung vị của 12 thần thông thường. */
export const GRADE_TARGET: Readonly<Record<TechniqueGrade, number>> = {
  yeu: 130,
  thuong: 75,
  manh: 45,
  cuc: 28,
};

const scaled = (data: GameData, id: string, k: number): GameData => ({
  ...data,
  activeSkills: data.activeSkills.map((s) =>
    s.id !== id
      ? s
      : {
          ...s,
          base: { ...s.base, damage: s.base.damage * k },
          upgrades: s.upgrades.map((u) => (u.damage ? { ...u, damage: u.damage * k } : u)),
        },
  ),
});

/** Số quái còn sống trung bình từ phút 4 tới phút 8, nhân `scale` vào sát thương. */
export function crowdLeft(skillId: string, scale = 1, seeds = SEEDS): number {
  const def = GAME_DATA.activeSkills.find((s) => s.id === skillId);
  if (!def) throw new RangeError(`không có thần thông "${skillId}"`);
  const data = scale === 1 ? GAME_DATA : scaled(GAME_DATA, skillId, scale);
  let sum = 0;
  for (const seed of seeds) {
    const w = new World(
      {
        seed: `do-chieu-${seed}`,
        zoneId: "thanh-van-son",
        characterId: "kiem-tu",
        viewW: 390,
        viewH: 720,
      },
      data,
    );
    w.skills = { ...w.skills, actives: [{ id: skillId, level: maxLevelOf(def) }], passives: [] };
    w.refreshStats();
    let alive = 0;
    for (let k = 0; w.t < TO_SEC; k++) {
      w.pendingLevelUps = 0;
      w.level = 1;
      w.xp = 0;
      w.hp = w.maxHp;
      w.step(DT, Math.cos(k * DT * 0.5), Math.sin(k * DT * 0.5));
      if (w.t >= FROM_SEC) alive += w.alive;
    }
    sum += alive / ((TO_SEC - FROM_SEC) / DT);
  }
  return sum / seeds.length;
}

/** Sát thương mỗi giây (theo lần ATK) lên một mục tiêu đứng yên cạnh người, tức là lúc đánh boss. */
export function singleDps(skillId: string, sec = 40): number {
  const def = GAME_DATA.activeSkills.find((s) => s.id === skillId);
  if (!def) throw new RangeError(`không có thần thông "${skillId}"`);
  const w = new World({
    seed: "do-don",
    zoneId: "thanh-van-son",
    characterId: "kiem-tu",
    viewW: 390,
    viewH: 720,
  });
  w.skills = { ...w.skills, actives: [{ id: skillId, level: maxLevelOf(def) }], passives: [] };
  w.refreshStats();
  const boss = w.monsterTypes.find((m) => m.tier === "boss");
  if (!boss) throw new RangeError("không có boss");
  const i = w.addMonster(boss, 60, 0, 1e9);
  for (let k = 0; w.t < sec; k++) {
    w.killWithin(Infinity, true);
    w.mx[i] = w.px + 60;
    w.my[i] = w.py;
    w.hp = w.maxHp;
    w.pendingLevelUps = 0;
    w.step(DT, 0, 0);
  }
  return (w.damageBySkill.get(skillId) ?? 0) / w.baseStats.atk / sec;
}

/** Hệ số nhân sát thương để chiêu rơi đúng `target`; chia đôi khoảng theo thang log. */
export function fitScale(skillId: string, target: number): number {
  let [lo, hi] = [Math.log(0.25), Math.log(6)];
  for (let n = 0; n < 5; n++) {
    const mid = (lo + hi) / 2;
    if (crowdLeft(skillId, Math.exp(mid)) > target) lo = mid;
    else hi = mid;
  }
  return Math.exp((lo + hi) / 2);
}

function main(argv: readonly string[]): void {
  const tune = argv.includes("--do");
  const ids = argv.filter((a) => !a.startsWith("--"));
  const list = GAME_DATA.activeSkills.filter((s) =>
    ids.length > 0
      ? ids.includes(s.id)
      : !tune || s.technique === true || s.innate === true || s.artifact === true,
  );
  if (!argv.includes("--phan")) {
    // Chia cho mỗi nhân CPU một phần rồi gom lại.
    const n = Math.min(availableParallelism(), list.length);
    for (let k = 0; k < n; k++) {
      const part = list.filter((_, i) => i % n === k).map((s) => s.id);
      const args = [...process.execArgv, fileURLToPath(import.meta.url), "--phan", ...part];
      spawn(process.execPath, tune ? [...args, "--do"] : args, { stdio: "inherit" });
    }
    return;
  }
  for (const s of list) {
    const grade =
      s.innate || s.artifact ? "manh" : GAME_DATA.techniques.find((t) => t.skill === s.id)?.grade;
    const kind = grade ?? (s.evolved ? "dung hợp" : "thường");
    if (tune && grade) {
      const k = fitScale(s.id, GRADE_TARGET[grade]);
      const damage = skillStatsAt(s, 1).damage * k;
      console.log(`${s.id}\t${grade}\tx${k.toFixed(2)}\tdamage ${damage.toFixed(2)}`);
    } else
      console.log(
        `${crowdLeft(s.id).toFixed(1).padStart(6)}\t${singleDps(s.id).toFixed(1).padStart(6)}\t${s.id}\t${kind}`,
      );
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
