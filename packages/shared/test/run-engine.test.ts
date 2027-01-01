import { RUN_REWARDS } from "../src/data/run-rewards.ts";
import { describe, expect, it } from "vitest";
import type { RunResult } from "../src/contracts/run.ts";
import { GAME_DATA } from "../src/data/index.ts";
import { Rng } from "../src/engine/rng.ts";
import {
  applyChoice,
  availableFusions,
  banish,
  computeRunRewards,
  fuse,
  fusionHint,
  levelForXp,
  levelUpCandidates,
  makeCatalog,
  openChest,
  reroll,
  rollLevelUpChoices,
  skillSlot,
  spawnBudget,
  validateRunResult,
  type RunSkillState,
} from "../src/engine/run/index.ts";

const cat = makeCatalog(GAME_DATA);
const zone = GAME_DATA.zones[0]!;
const normalIds = GAME_DATA.activeSkills.filter((s) => !s.evolved).map((s) => s.id);
const passiveIds = GAME_DATA.passiveSkills.map((s) => s.id);

const start = (over: Partial<RunSkillState> = {}): RunSkillState => ({
  actives: [{ id: "ngu-kiem", level: 1 }],
  passives: [],
  banished: [],
  rerollsLeft: 2,
  banishesLeft: 1,
  luck: 0,
  ...over,
});

const offeredIds = (state: RunSkillState, rolls = 300) => {
  const rng = Rng.fromSeed("offer");
  const ids = new Set<string>();
  for (let i = 0; i < rolls; i++)
    for (const c of rollLevelUpChoices(rng, state, cat)) ids.add(c.id);
  return ids;
};

describe("rollLevelUpChoices", () => {
  it("cùng seed cùng trạng thái ra cùng lựa chọn, đủ 3 cái, không trùng", () => {
    const a = rollLevelUpChoices(Rng.fromSeed(7), start(), cat);
    expect(a).toEqual(rollLevelUpChoices(Rng.fromSeed(7), start(), cat));
    expect(a).toHaveLength(3);
    expect(new Set(a.map((c) => c.id)).size).toBe(3);
  });

  it("cơ duyên đủ cao thì có 4 lựa chọn", () => {
    expect(rollLevelUpChoices(Rng.fromSeed(1), start({ luck: 50 }), cat)).toHaveLength(4);
  });

  it("không đưa ra thần thông đã cấp 8", () => {
    const ids = offeredIds(start({ actives: [{ id: "ngu-kiem", level: 8 }] }));
    expect(ids.has("ngu-kiem")).toBe(false);
  });

  it("đủ 5 ô công kích thì không đưa thần thông công kích mới, chỉ nâng cái đang có", () => {
    const full = normalIds.slice(0, 5).map((id) => ({ id, level: 2 }));
    const choices = levelUpCandidates(start({ actives: full }), cat).filter(
      (c) => c.kind === "active",
    );
    expect(choices.length).toBe(5);
    for (const c of choices) expect(c.level).toBe(3);
  });

  it("đủ 5 ô bị động thì không đưa bị động mới", () => {
    const full = passiveIds.slice(0, 5).map((id) => ({ id, level: 1 }));
    const ids = offeredIds(start({ passives: full }));
    for (const id of passiveIds.slice(5)) expect(ids.has(id)).toBe(false);
  });

  it("bốn ô riêng không chiếm ô công kích, và ngược lại", () => {
    const arts = GAME_DATA.activeSkills.filter((s) => s.technique).map((s) => s.id);
    const [main = "", a = "", b = ""] = arts;
    const pool = normalIds;
    const own = [
      { id: "that-tinh-kiem-tran", level: 1 },
      { id: main, level: 1 },
      { id: "ngu-loi-an", level: 1 },
    ];
    const extra = { unlocked: [a, b] };
    const four = [...own, ...pool.slice(0, 4).map((id) => ({ id, level: 1 }))];
    const open = start({ ...extra, actives: four });
    expect(open.actives.map((s) => skillSlot(s.id, open, cat)).slice(0, 4)).toEqual([
      "tu-si",
      "chinh",
      "phap-bao",
      "cong-kich",
    ]);
    expect(offeredIds(open).has(pool[4] ?? "")).toBe(true);
    const full = start({ ...extra, actives: [...four, { id: pool[4] ?? "", level: 1 }] });
    expect(offeredIds(full).has(pool[5] ?? "")).toBe(false);
    // Đầy ô công kích vẫn nhận được chiêu phụ và nâng được ba chiêu có sẵn.
    for (const id of [a, b, ...own.map((s) => s.id)]) expect(offeredIds(full).has(id)).toBe(true);
  });

  it("nhận một chiêu phụ rồi thì chiêu phụ kia không ra nữa", () => {
    const [a = "", b = ""] = GAME_DATA.activeSkills.filter((s) => s.technique).map((s) => s.id);
    const ids = offeredIds(start({ unlocked: [a, b], actives: [{ id: a, level: 1 }] }));
    expect(ids.has(a)).toBe(true);
    expect(ids.has(b)).toBe(false);
  });

  it("không mặc thì chiêu pháp bảo không ra, mặc thì ra và nâng được", () => {
    const relics = GAME_DATA.activeSkills.filter((s) => s.artifact).map((s) => s.id);
    const bare = offeredIds(start());
    for (const id of relics) expect(bare.has(id)).toBe(false);
    const unlocked = ["ngu-loi-an"];
    for (const actives of [[], [{ id: "ngu-loi-an", level: 1 }]]) {
      const worn = offeredIds(start({ unlocked, actives }));
      expect(relics.filter((id) => worn.has(id))).toEqual(unlocked);
    }
  });

  it("không bao giờ đưa ra thần thông dung hợp", () => {
    const evolved = GAME_DATA.activeSkills.filter((s) => s.evolved).map((s) => s.id);
    const ids = offeredIds(start());
    for (const id of evolved) expect(ids.has(id)).toBe(false);
  });

  it("đầy hết thì trả lựa chọn dự phòng thay vì mảng rỗng", () => {
    const state = start({
      actives: normalIds.slice(0, 5).map((id) => ({ id, level: 8 })),
      passives: passiveIds.slice(0, 5).map((id) => ({ id, level: 8 })),
    });
    expect(rollLevelUpChoices(Rng.fromSeed(1), state, cat).map((c) => c.kind)).toEqual([
      "fallback",
      "fallback",
    ]);
  });
});

describe("chọn, làm mới, cấm", () => {
  it("chọn thần thông mới thì thêm cấp 1, chọn cái đang có thì lên cấp", () => {
    const s0 = start();
    const offered = [
      { kind: "active", id: "ngu-kiem", level: 2 },
      { kind: "active", id: "hoa-cau", level: 1 },
    ] as const;
    const s1 = applyChoice(s0, offered, offered[0]);
    expect(s1.ok && s1.value.actives).toEqual([{ id: "ngu-kiem", level: 2 }]);
    const s2 = applyChoice(s0, offered, offered[1]);
    expect(s2.ok && s2.value.actives.map((s) => s.id)).toEqual(["ngu-kiem", "hoa-cau"]);
    expect(s0.actives).toHaveLength(1);
  });

  it("lựa chọn không nằm trong danh sách vừa rút thì bị từ chối", () => {
    const r = applyChoice(start(), [], { kind: "active", id: "hoa-cau", level: 1 });
    expect(r).toEqual({ ok: false, code: "CHOICE_NOT_OFFERED" });
  });

  it("làm mới tốn lượt, hết lượt thì báo lỗi", () => {
    const rng = Rng.fromSeed(3);
    const r = reroll(rng, start({ rerollsLeft: 1 }), cat);
    expect(r.ok && r.value.state.rerollsLeft).toBe(0);
    expect(reroll(rng, start({ rerollsLeft: 0 }), cat)).toEqual({
      ok: false,
      code: "NO_REROLLS_LEFT",
    });
  });

  it("cấm thì không xuất hiện lại trong trận", () => {
    const rng = Rng.fromSeed(5);
    const s = start();
    const offered = rollLevelUpChoices(rng, s, cat);
    const target = offered[0]!.id;
    const r = banish(rng, s, offered, target, cat);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.state.banishesLeft).toBe(0);
    expect(r.value.choices.some((c) => c.id === target)).toBe(false);
    expect(offeredIds(r.value.state).has(target)).toBe(false);
    expect(banish(rng, r.value.state, r.value.choices, r.value.choices[0]!.id, cat)).toEqual({
      ok: false,
      code: "NO_BANISHES_LEFT",
    });
  });
});

describe("dung hợp", () => {
  const ready = start({
    actives: [{ id: "ngu-kiem", level: 8 }],
    passives: [{ id: "kiem-tam", level: 1 }],
  });
  const vanKiem = GAME_DATA.fusions.find((f) => f.id === "van-kiem")!;

  it("cần thần thông cấp tối đa và đúng bị động", () => {
    expect(availableFusions(ready, cat).map((f) => f.id)).toEqual(["van-kiem"]);
    expect(
      availableFusions(
        start({ actives: [{ id: "ngu-kiem", level: 7 }], passives: ready.passives }),
        cat,
      ),
    ).toEqual([]);
    expect(availableFusions(start({ actives: ready.actives }), cat)).toEqual([]);
  });

  it("thay đúng ô, thần thông gốc không quay lại bảng lên cấp", () => {
    const fused = fuse(ready, vanKiem, cat);
    expect(fused.actives).toEqual([{ id: "van-kiem-quy-tong", level: 1 }]);
    expect(offeredIds(fused).has("ngu-kiem")).toBe(false);
    expect(() => fuse(start(), vanKiem, cat)).toThrow(RangeError);
  });

  it("mở rương ưu tiên dung hợp, không có thì nâng một thứ chưa tối đa", () => {
    const chest = openChest(Rng.fromSeed(1), ready, cat);
    expect(chest.kind).toBe("fused");
    const up = openChest(Rng.fromSeed(1), start(), cat);
    expect(up).toMatchObject({ kind: "upgraded", id: "ngu-kiem", level: 2 });
  });
});

const goodResult = (over: Partial<RunResult> = {}): RunResult => ({
  status: "victory",
  survivedSec: 960,
  kills: 3000,
  elitesKilled: 4,
  bossKilled: true,
  chestsOpened: 5,
  level: 40,
  finalSkills: [
    { id: "van-kiem-quy-tong", level: 1 },
    { id: "kiem-tam", level: 8 },
  ],
  damageBySkill: { "ngu-kiem": 120000, "van-kiem-quy-tong": 80000 },
  ...over,
});
const cfg = { zoneId: "thanh-van-son", characterId: "kiem-tu" };

describe("validateRunResult", () => {
  it("kết quả hợp lý thì qua", () => {
    expect(validateRunResult(goodResult(), cfg, cat)).toMatchObject({ ok: true });
  });

  it.each<[string, Partial<RunResult>, RegExp]>([
    ["số yêu thú vượt trần sinh", { kills: spawnBudget(zone, 960) + 1 }, /trần sinh/],
    [
      "thời gian vượt thời lượng giới",
      { survivedSec: 900 + GAME_DATA.runRules.bossFightMaxSec + 1 },
      /vượt thời lượng/,
    ],
    [
      "hạ boss trước khi boss ra",
      { survivedSec: 600, bossKilled: true, status: "dead", kills: 100 },
      /trước khi boss/,
    ],
    ["thắng mà chưa hạ boss", { bossKilled: false }, /chưa hạ boss/],
    ["tinh anh nhiều hơn số đã ra", { elitesKilled: 99 }, /tinh anh/],
    ["cấp quá cao so với linh khí", { level: 500 }, /cấp 500/],
    ["thần thông cấp 9", { finalSkills: [{ id: "ngu-kiem", level: 9 }] }, /vượt tối đa/],
    [
      "thần thông không tồn tại",
      { finalSkills: [{ id: "khong-co", level: 1 }] },
      /không có thần thông/,
    ],
    [
      "7 thần thông công kích",
      { finalSkills: normalIds.slice(0, 7).map((id) => ({ id, level: 1 })) },
      /7 thần thông hợp kích/,
    ],
  ])("%s thì báo lỗi", (_name, over, msg) => {
    const r = validateRunResult(goodResult(over), cfg, cat);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues.join("\n")).toMatch(msg);
  });

  it("sai kiểu dữ liệu thì báo lỗi, không ném exception", () => {
    expect(validateRunResult({ status: "win" }, cfg, cat).ok).toBe(false);
  });

  it("giới không tồn tại thì báo lỗi", () => {
    expect(validateRunResult(goodResult(), { ...cfg, zoneId: "x" }, cat).ok).toBe(false);
  });
});

describe("spawnBudget, levelForXp", () => {
  it("trần sinh cộng đúng theo từng đợt và dừng ở hết giờ", () => {
    expect(spawnBudget(zone, 0)).toBe(0);
    expect(spawnBudget(zone, 60)).toBe(72);
    expect(spawnBudget(zone, 120)).toBe(72 + 144);
    expect(spawnBudget(zone, 900)).toBe(spawnBudget(zone, 2000));
  });

  it("đường cong linh khí: 5 lên cấp 2, thêm 14 lên cấp 3", () => {
    expect(levelForXp(4, GAME_DATA.runRules)).toBe(1);
    expect(levelForXp(5, GAME_DATA.runRules)).toBe(2);
    expect(levelForXp(18, GAME_DATA.runRules)).toBe(2);
    expect(levelForXp(19, GAME_DATA.runRules)).toBe(3);
  });
});

describe("computeRunRewards", () => {
  const ctx = { zone, spiritRootElements: 3, cultivationBonus: 0 };
  const TIER_1 = RUN_REWARDS.cultivation.byTier[0];

  it("tu vi theo đúng công thức mục 1.3", () => {
    const r = computeRunRewards(Rng.fromSeed(1), goodResult(), ctx);
    // (20·15 + 50·4 + 200·1) · hệ số giới bậc 1 · Tam linh căn 1.0
    expect(r.cultivationExp).toBe(Math.floor(700 * TIER_1));
    const thien = computeRunRewards(Rng.fromSeed(1), goodResult(), {
      ...ctx,
      spiritRootElements: 1,
      cultivationBonus: 0.2,
    });
    expect(thien.cultivationExp).toBe(Math.floor(700 * TIER_1 * 2 * 1.2));
  });

  it("cùng seed cùng kết quả ra cùng phần thưởng", () => {
    expect(computeRunRewards(Rng.fromSeed(9), goodResult(), ctx)).toEqual(
      computeRunRewards(Rng.fromSeed(9), goodResult(), ctx),
    );
  });

  it("chết vẫn giữ tu vi và linh thạch theo yêu thú, mất thưởng hoàn thành", () => {
    const win = computeRunRewards(Rng.fromSeed(2), goodResult(), ctx);
    const dead = computeRunRewards(
      Rng.fromSeed(2),
      goodResult({ status: "dead", bossKilled: false }),
      ctx,
    );
    expect(dead.cultivationExp).toBe(Math.floor((700 - 200) * TIER_1));
    expect(win.spiritStones - dead.spiritStones).toBe(200);
    expect(win.insight - dead.insight).toBe(3);
  });
});

describe("tăng tốc và gợi ý hợp kích", () => {
  it("thưởng theo phút tính bằng phút thật, thưởng theo yêu thú giữ nguyên", () => {
    const r: RunResult = {
      status: "dead",
      survivedSec: 600,
      kills: 500,
      elitesKilled: 0,
      bossKilled: false,
      chestsOpened: 0,
      level: 10,
      finalSkills: [],
      damageBySkill: {},
    };
    const pay = (x: RunResult) =>
      computeRunRewards(Rng.fromSeed("t"), x, { zone, spiritRootElements: 3, cultivationBonus: 0 });
    const slow = pay(r);
    const fast = pay({ ...r, playSec: 300 });
    expect(fast.cultivationExp).toBe(Math.floor(slow.cultivationExp / 2));
    expect(fast.spiritStones).toBe(slow.spiritStones);
  });

  it("báo hợp kích khi đang cầm nửa còn lại", () => {
    const f = cat.data.fusions[0]!;
    const own = start({ actives: [{ id: f.skill, level: 3 }] });
    const passive = { kind: "passive", id: f.passive, level: 1 } as const;
    expect(fusionHint(own, passive, cat)?.id).toBe(f.id);
    expect(fusionHint(own, { ...passive, level: 2 }, cat)).toBeNull();
    const active = { kind: "active", id: f.skill, level: 4 } as const;
    expect(fusionHint(own, active, cat)).toBeNull();
    const both = start({ actives: own.actives, passives: [{ id: f.passive, level: 1 }] });
    expect(fusionHint(both, active, cat)?.id).toBe(f.id);
    const done = start({ actives: [{ id: f.result, level: 1 }] });
    expect(fusionHint(done, passive, cat)).toBeNull();
  });
});
