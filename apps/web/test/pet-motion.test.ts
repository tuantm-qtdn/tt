import { GAME_DATA, PETS } from "@tt/shared";
import { describe, expect, it } from "vitest";
import {
  PET_ACTIONS,
  PET_COLUMNS,
  PET_LOOKS,
  petFrame,
  petFrameCount,
} from "../src/game/pet-anim.ts";
import { type PetInput, PetMotion } from "../src/game/pet-motion.ts";
import { summonTexture } from "../src/game/visuals.ts";
import { PET_RIGS } from "../scripts/pet-rig.ts";

const DT = 1 / 60;
const at = (more: Partial<PetInput> = {}): PetInput => ({
  x: 0,
  y: 0,
  cd: 0,
  target: null,
  ...more,
});

describe("động tác linh sủng", () => {
  it("mọi linh sủng và linh thú triệu hồi đều có dải khung", () => {
    const summons = GAME_DATA.activeSkills.filter((s) => s.kind === "summon").map(summonTexture);
    const need = [...PETS.map((p) => p.sprite), ...summons];
    expect(need.filter((k) => !PET_LOOKS[k] || !(PET_LOOKS[k].strip || PET_RIGS[k]))).toEqual([]);
  });

  it("số khung khai báo khớp số thế, không trùng ô", () => {
    const seen: number[] = [];
    for (const [key, look] of Object.entries(PET_LOOKS))
      for (const a of PET_ACTIONS) {
        if (look.style) expect(look.style[a], `${key} ${a}`).toHaveLength(petFrameCount(a));
        for (let i = 0; i < petFrameCount(a); i++) seen.push(petFrame(key, a, i));
      }
    expect(seen).toEqual(seen.map((_, i) => i));
    expect(seen).toHaveLength(Object.keys(PET_LOOKS).length * PET_COLUMNS);
  });

  it("lấy đà trước cú đánh, lao về phía mục tiêu rồi trở lại chỗ cũ", () => {
    const m = new PetMotion("beast", 0);
    const target = { x: 30, y: 0 };
    m.update(DT, at({ cd: 0.05, target }));
    expect(m.action).toBe("windup");
    expect(m.x).toBeLessThan(0);
    m.update(DT, at({ cd: 0.9 }));
    expect(m.struck).toBe(true);
    let far = 0;
    let landed = 0;
    for (let i = 1; i < 60; i++) {
      m.update(DT, at({ cd: 0.9 - i * DT }));
      expect(m.struck).toBe(false);
      far = Math.max(far, m.x);
      if (m.landed) landed++;
    }
    expect(far).toBeGreaterThan(15);
    expect(landed).toBe(1);
    expect(m.x).toBeCloseTo(0);
  });

  it("di chuyển thì chạy và quay mặt theo hướng đi, đứng lại thì nghỉ", () => {
    const m = new PetMotion("beast", 0);
    for (let i = 0; i < 30; i++) m.update(DT, at({ x: i * 3 }));
    expect([m.action, m.right]).toEqual(["run", true]);
    for (let i = 0; i < 60; i++) m.update(DT, at({ x: 87 }));
    expect(m.action).toBe("idle");
  });

  it("trận dừng thì đứng hình", () => {
    const m = new PetMotion("bird", 0);
    for (let i = 0; i < 10; i++) m.update(DT, at({ x: i * 3 }));
    const pose = () => [m.x, m.y, m.lift, m.rot, m.action, m.frame];
    m.update(0, at({ x: 27 }));
    const a = pose();
    m.update(0, at({ x: 27 }));
    expect(pose()).toEqual(a);
  });
});
