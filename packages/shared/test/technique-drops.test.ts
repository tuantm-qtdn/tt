import { describe, expect, it } from "vitest";
import {
  NO_MISSES,
  RARE_GROUPS,
  RARE_SCROLLS,
  rareBooks,
  rollRareScrolls,
  GAME_DATA,
  pickTechnique,
  Rng,
  scrollQuality,
  TECHNIQUE_GRADES,
  TECHNIQUES,
  TECHNIQUES_BY_ZONE,
  techniquesIn,
  techniqueZone,
  type Zone,
} from "../src/index.ts";

const zones = [...GAME_DATA.zones].sort((a, b) => a.tier - b.tier);
const first = zones[0] as Zone;
const last = zones.at(-1) as Zone;

describe("mở khóa công pháp theo giới", () => {
  it("mỗi công pháp mở ở đúng một giới, giới nào cũng mở thêm vài quyển", () => {
    const listed = Object.values(TECHNIQUES_BY_ZONE).flat();
    expect([...listed].sort()).toEqual(TECHNIQUES.map((t) => t.id).sort());
    expect(Object.keys(TECHNIQUES_BY_ZONE).sort()).toEqual(zones.map((z) => z.id).sort());
    for (const z of zones) expect(TECHNIQUES_BY_ZONE[z.id]?.length, z.id).toBeGreaterThan(2);
  });

  it("mức mạnh trải khắp đường đi, không dồn về giới cao", () => {
    const half = zones.slice(0, 7).map((z) => z.id);
    for (const g of TECHNIQUE_GRADES) {
      const from = TECHNIQUES.filter((t) => t.grade === g.id).map((t) => techniqueZone(t.id)?.id);
      expect(
        from.some((id) => half.includes(id ?? "")),
        g.id,
      ).toBe(true);
      expect(
        from.some((id) => !half.includes(id ?? "")),
        g.id,
      ).toBe(true);
    }
  });

  it("giới đầu chỉ rơi quyển của mình, giới sau rơi cả quyển của giới trước", () => {
    expect(techniquesIn(first).map((x) => x.technique.id)).toEqual(
      expect.arrayContaining([...(TECHNIQUES_BY_ZONE[first.id] ?? [])]),
    );
    expect(techniquesIn(first)).toHaveLength(TECHNIQUES_BY_ZONE[first.id]?.length ?? 0);
    expect(techniquesIn(last).length).toBeGreaterThan(60);
  });

  it("phẩm bí tịch chặn theo bậc giới, giới cao thì ra đủ phẩm", () => {
    expect(scrollQuality(first, "than")).toBe("linh");
    expect(scrollQuality(first, "pham")).toBe("pham");
    expect(scrollQuality(last, "than")).toBe("than");
  });

  it("quyển rất mạnh hiếm hơn quyển yếu cùng giới", () => {
    const rng = Rng.fromSeed("bi-tich");
    const count = new Map<string, number>();
    for (let i = 0; i < 20000; i++) {
      const id = pickTechnique(rng, last).id;
      count.set(id, (count.get(id) ?? 0) + 1);
    }
    const mean = (g: string) => {
      const ids = TECHNIQUES.filter((t) => t.grade === g && techniqueZone(t.id)?.id !== last.id);
      return ids.reduce((s, t) => s + (count.get(t.id) ?? 0), 0) / ids.length;
    };
    expect(mean("cuc")).toBeLessThan(mean("manh"));
    expect(mean("manh")).toBeLessThan(mean("yeu"));
    expect(mean("cuc")).toBeGreaterThan(0);
    // 20.000 lần bốc mất 1 tới 2 giây, máy bận thì quá hạn 5 giây mặc định.
  }, 20_000);
});

describe("bí tịch vô cùng hiếm", () => {
  const all = RARE_GROUPS.flatMap((g) => rareBooks(g).map((t) => t.id));

  it("có 8 quyển Quang, Ám và 3 quyển Hỗn Độn, không lẫn vào đồ rơi thường hay Bảo Các", () => {
    expect(rareBooks("quang-am")).toHaveLength(8);
    expect(rareBooks("hon-don")).toHaveLength(3);
    for (const z of zones) expect(techniquesIn(z).some((x) => x.technique.rare)).toBe(false);
  });

  it("trung bình đúng số lần hạ boss đã hứa, không bao giờ quá mức chắc chắn", () => {
    const rng = Rng.fromSeed("hiem");
    let misses = NO_MISSES;
    const found = { "quang-am": 0, "hon-don": 0 };
    const runs = 120_000;
    for (let i = 0; i < runs; i++) {
      const r = rollRareScrolls(rng.fork(`${i}`), last, { misses, owned: [] });
      misses = r.misses;
      for (const g of RARE_GROUPS) {
        expect(misses[g]).toBeLessThan(RARE_SCROLLS[g].pity);
        if (misses[g] === 0) found[g]++;
      }
    }
    for (const g of RARE_GROUPS) {
      const mean = runs / found[g];
      expect(mean / RARE_SCROLLS[g].average, g).toBeGreaterThan(0.92);
      expect(mean / RARE_SCROLLS[g].average, g).toBeLessThan(1.08);
    }
  }, 30_000);

  it("giới chưa tới thì không rơi và không cộng dồn", () => {
    const at = (tier: number) => zones.find((z) => z.tier === tier) as Zone;
    const misses = { "quang-am": 59, "hon-don": 249 };
    const roll = (z: Zone) => rollRareScrolls(Rng.fromSeed("x"), z, { misses, owned: [] });
    expect(roll(at(14))).toEqual({ scrolls: [], misses });
    expect(roll(at(17)).misses).toEqual({ "quang-am": 0, "hon-don": 249 });
    expect(roll(at(18)).scrolls).toHaveLength(2);
  });

  it("ưu tiên quyển chưa có, đủ hết rồi mới ra bản trùng", () => {
    const misses = { "quang-am": 59, "hon-don": 249 };
    const wanted = rareBooks("hon-don")[1]!.id;
    for (let i = 0; i < 20; i++) {
      const roll = (owned: string[]) =>
        rollRareScrolls(Rng.fromSeed(`u${i}`), last, { misses, owned }).scrolls;
      expect(roll(all.filter((id) => id !== wanted)).at(-1)?.techniqueId).toBe(wanted);
      expect(roll(all)).toHaveLength(2);
    }
  });
});
