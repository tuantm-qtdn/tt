import { describe, expect, it } from "vitest";
import {
  canBreakthrough,
  daoSeedsToPick,
  GAME_DATA,
  GameState,
  gatePillsToCraft,
  metaToBuy,
  REALMS,
  scrollCode,
  techniquesToDo,
} from "../src/index.ts";

type Player = NonNullable<GameState["player"]>;

const player = (over: Record<string, unknown> = {}, row: Record<string, unknown> = {}): Player =>
  GameState.parse({
    player: {
      name: "Vân Tiêu",
      pillToxicity: 0,
      version: 1,
      currencies: { "linh-thach": 0, "ngo-dao": 0, "tinh-thiet": 0, "thap-an": 0 },
      characters: [
        { id: "kiem-tu", unlocked: true, realmLevel: 8, cultivationExp: 0, masteryExp: 0, ...row },
        { id: "ma-tu", unlocked: false, realmLevel: 0, cultivationExp: 0, masteryExp: 0 },
      ],
      zones: [],
      activeRun: null,
      buffs: [],
      stacks: [],
      ...over,
    },
  }).player!;

const herbs = (short = 0) =>
  GAME_DATA.recipes
    .find((r) => r.id === "truc-co-dan")!
    .herbs.map((h) => ({ code: h.herb, quality: "pham", qty: h.qty - short }));

describe("việc làm được ngay", () => {
  it("Luyện đan: đủ nguyên liệu đan độ kiếp và chưa có viên nào", () => {
    expect(gatePillsToCraft(player(), GAME_DATA)).toBe(0);
    expect(gatePillsToCraft(player({ stacks: herbs(1) }), GAME_DATA)).toBe(0);
    expect(gatePillsToCraft(player({ stacks: herbs() }), GAME_DATA)).toBe(1);
    const pill = { code: "truc-co-dan", quality: "pham", qty: 1 };
    expect(gatePillsToCraft(player({ stacks: [...herbs(), pill] }), GAME_DATA)).toBe(0);
  });

  it("độ kiếp cần đầy tu vi và có đan", () => {
    const pill = { stacks: [{ code: "truc-co-dan", quality: "pham", qty: 1 }] };
    const can = (p: Player) => canBreakthrough(p, p.characters[0]!, GAME_DATA);
    expect(can(player(pill))).toBe(false);
    const full = { cultivationExp: REALMS[8]!.expToNext };
    expect(can(player({}, full))).toBe(false);
    expect(can(player(pill, full))).toBe(true);
  });

  it("Linh mạch đếm nút đủ tiền; Đạo chủng đếm lần chọn còn nợ của tu sĩ đã mở", () => {
    expect(metaToBuy(player(), GAME_DATA)).toBe(0);
    const rich = { "linh-thach": 1e9, "ngo-dao": 0, "tinh-thiet": 0, "thap-an": 0 };
    expect(metaToBuy(player({ currencies: rich }), GAME_DATA)).toBeGreaterThan(0);
    expect(daoSeedsToPick(player(), GAME_DATA)).toBe(0);
    expect(daoSeedsToPick(player({}, { realmLevel: 18 }), GAME_DATA)).toBe(2);
  });

  it("Công pháp: ô trống, bí tịch học được, lên tầng", () => {
    const todo = (p: Player) => techniquesToDo(p, p.characters[0]!, GAME_DATA);
    const learned = { techniques: [{ techniqueId: "canh-kim-quyet", quality: "pham", layer: 1 }] };
    expect(todo(player())).toEqual({ empty: 0, learn: 0, upgrade: 0, breaks: 0 });
    expect(todo(player(learned))).toEqual({ empty: 1, learn: 0, upgrade: 0, breaks: 0 });
    const scroll = (quality: string) => ({
      stacks: [{ code: scrollCode("canh-kim-quyet"), quality, qty: 1 }],
    });
    expect(todo(player({ ...learned, ...scroll("pham") })).learn).toBe(0);
    expect(todo(player({ ...learned, ...scroll("linh") })).learn).toBe(1);
    const insight = {
      currencies: { "linh-thach": 0, "ngo-dao": 1e6, "tinh-thiet": 0, "thap-an": 0 },
    };
    expect(todo(player({ ...learned, ...insight }, { techniques: ["canh-kim-quyet"] }))).toEqual({
      empty: 0,
      learn: 0,
      upgrade: 1,
      breaks: 0,
    });
  });
});
