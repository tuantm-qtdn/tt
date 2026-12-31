import { PETS, Rng } from "@tt/shared";
import { describe, expect, it } from "vitest";
import {
  type Beat,
  beatFrame,
  firstBeat,
  hops,
  nextBeat,
  spotX,
  yardOf,
} from "../src/game/home-pet.ts";
import { petFrame } from "../src/game/pet-anim.ts";

/** Cho một con sống `n` việc liền nhau. */
function live(width: number, zoom: number, owner: number, roam: boolean, n = 400): Beat[] {
  const rng = Rng.fromSeed(`${width}-${roam}`);
  const yard = yardOf(width, zoom, owner);
  const beats = [firstBeat(1)];
  while (beats.length < n) {
    const last = beats.at(-1);
    if (last) beats.push(nextBeat(last, yard, zoom, roam, () => rng.next()));
  }
  return beats;
}

const SCENES = [
  [360, 3, 3],
  [390, 3, 4],
  [660, 4, 7.5],
] as const;

describe("linh sủng ở động phủ", () => {
  it.each(SCENES)("cảnh rộng %i: đi dạo, nô đùa mà không ra khỏi màn", (width, zoom, owner) => {
    const yard = yardOf(width, zoom, owner);
    const beats = live(width, zoom, owner, true);
    expect(new Set(beats.map((b) => b.act))).toEqual(new Set(["rest", "walk", "play"]));
    expect(new Set(beats.map((b) => b.side))).toEqual(new Set([1, -1]));
    for (const b of beats) {
      expect(Math.abs(spotX(b, yard))).toBeGreaterThanOrEqual(yard.inner);
      expect(Math.abs(spotX(b, yard)) + 14 * zoom).toBeLessThanOrEqual(width / 2);
      expect(b.ms).toBeGreaterThanOrEqual(300);
    }
  });

  it("đi đâu quay mặt về đó", () => {
    const yard = yardOf(390, 3, 4);
    const beats = live(390, 3, 4, true);
    beats.forEach((b, i) => {
      const from = beats[i - 1];
      if (b.act === "walk" && from) expect(b.right).toBe(spotX(b, yard) > spotX(from, yard));
    });
  });

  it("đi hai con thì mỗi con giữ một bên", () => {
    for (const [width, zoom, owner] of SCENES)
      expect(live(width, zoom, owner, false).every((b) => b.side === 1)).toBe(true);
  });

  it("con nào cũng có đủ khung cho mọi việc", () => {
    for (const p of PETS)
      for (const act of ["rest", "walk", "play"] as const)
        for (let i = 0; i < 12; i++)
          expect(petFrame(p.sprite, ...beatFrame(act, hops(p.sprite), i))).toBeGreaterThanOrEqual(
            0,
          );
  });
});
