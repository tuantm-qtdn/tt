import { describe, expect, it } from "vitest";
import {
  carriedPets,
  computeStats,
  feedPet,
  foodExp,
  fuseNeed,
  GAME_DATA,
  mergeCopy,
  petExpAt,
  petLevel,
  petMaxLevel,
  PETS,
  type PetView,
  spareCode,
  sparePet,
  stackName,
} from "../src/index.ts";

const fox = PETS[0]!;

describe("linh sủng", () => {
  it("id không trùng, giới mở khóa có thật, mỗi hệ đều có con", () => {
    expect(new Set(PETS.map((p) => p.id)).size).toBe(PETS.length);
    for (const p of PETS)
      if (p.unlock.kind === "zoneCleared") {
        const { zoneId } = p.unlock;
        expect(GAME_DATA.zones.some((z) => z.id === zoneId)).toBe(true);
      }
    expect(new Set(PETS.map((p) => p.element)).size).toBe(5);
    expect(PETS.filter((p) => p.unlock.kind === "default")).toHaveLength(1);
  });

  it("mã con trùng đi về đúng một con và có tên", () => {
    for (const p of PETS) expect(sparePet(spareCode(p.id))).toBe(p);
    expect(sparePet("linh-chi")).toBeUndefined();
    expect(stackName(spareCode(fox.id))).toContain(fox.name);
  });

  it("cấp dừng ở trần của phẩm", () => {
    expect(petLevel(0, "pham")).toBe(1);
    expect(petLevel(petExpAt(5) - 1, "pham")).toBe(4);
    expect(petLevel(petExpAt(5), "pham")).toBe(5);
    expect(petLevel(1e9, "pham")).toBe(petMaxLevel("pham"));
    expect(petLevel(1e9, "than")).toBe(petMaxLevel("than"));
  });

  it("cho ăn dừng khi đầy cấp, không ăn phí", () => {
    const cap = petExpAt(petMaxLevel("pham"));
    const r = feedPet(
      fox,
      { quality: "pham", exp: cap - 70 },
      { code: spareCode(fox.id), quality: "pham", qty: 9 },
    );
    expect(r).toMatchObject({ used: 2, exp: cap, stones: 140 });
    expect(
      feedPet(fox, { quality: "pham", exp: cap }, { code: "linh-chi", quality: "pham", qty: 1 })
        .used,
    ).toBe(0);
    // Linh Chi hệ Mộc, cùng hệ với cáo.
    expect(foodExp(fox, "linh-chi", "pham")).toBeGreaterThan(foodExp(fox, "huyet-sam", "pham"));
    expect(foodExp(fox, "linh-thach", "pham")).toBe(0);
  });

  it("dung hợp cần ba con tính cả con đang nuôi; ghép xong cho ăn không lời hơn", () => {
    expect(fuseNeed("linh", "linh")).toBe(2);
    expect(fuseNeed("linh", "pham")).toBe(3);
    expect(fuseNeed("linh", "huyen")).toBeNull();
    expect(fuseNeed("than", "than")).toBeNull();
    expect(foodExp(fox, spareCode(fox.id), "linh")).toBe(
      3 * foodExp(fox, spareCode(fox.id), "pham"),
    );
  });

  it("nở trùng thì giữ nuôi con phẩm cao hơn", () => {
    expect(mergeCopy("pham", "dia")).toEqual({ main: "dia", spare: "pham" });
    expect(mergeCopy("dia", "pham")).toEqual({ main: "dia", spare: "pham" });
  });

  it("chỉ Ngự thú sư mang con phụ", () => {
    const pets: PetView[] = [
      { id: "kim-loi-thu", quality: "linh", exp: 0, slot: 2 },
      { id: "thanh-linh-ho", quality: "pham", exp: 0, slot: 1 },
      { id: "bach-trach", quality: "pham", exp: 0, slot: null },
    ];
    expect(carriedPets(pets, "kiem-tu", GAME_DATA).map((p) => p.id)).toEqual(["thanh-linh-ho"]);
    expect(carriedPets(pets, "ngu-thu-su", GAME_DATA).map((p) => p.id)).toEqual([
      "thanh-linh-ho",
      "kim-loi-thu",
    ]);
  });

  it("Huyền Quy, Nguyệt Thố, Tỳ Hưu cộng vào chỉ số", () => {
    const of = (id: string, quality: "pham" | "than") =>
      computeStats({ realmLevel: 0, buffs: [], pets: [{ id, quality, level: 1 }] }, GAME_DATA);
    expect(of("huyen-quy", "pham").wardSec).toBe(45);
    expect(of("huyen-quy", "than").wardSec).toBe(20);
    expect(of("nguyet-tho", "than").mods.cooldown).toBe(10);
    expect(of("ty-huu", "pham").bossDamage).toBe(4);
    expect(of("thanh-linh-ho", "than").wardSec).toBe(0);
  });

  it("Bạch Trạch cộng linh khí và linh thạch", () => {
    const s = computeStats(
      { realmLevel: 0, buffs: [], pets: [{ id: "bach-trach", quality: "pham", level: 1 }] },
      GAME_DATA,
    );
    expect(s.mods.growth).toBe(4);
    expect(s.stonesPct).toBe(5);
  });
});
