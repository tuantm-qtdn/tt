import type { GearSet } from "./schema.ts";

/**
 * Năm bộ trang bị, mỗi bộ bốn món (mẫu có `set` trong equipment.ts). Mỗi giới rơi đúng một bộ và mỗi
 * bộ rơi ở ba hoặc bốn giới, có ít nhất một giới cuối game. Bốn ô của bộ này thường không trùng hết ô của bộ
 * khác, nên mặc được hai bộ đủ 4 món (Thanh Ngọc với Huyền Băng, Huyết Viêm với Tử Lôi), hoặc 4 + 2 + 2.
 */
export const GEAR_SETS: readonly GearSet[] = [
  {
    id: "bo-thanh-ngoc",
    name: "Thanh Ngọc",
    short: "Ngọc",
    element: "moc",
    zones: ["thanh-van-son", "van-doc-trach", "thai-hu-me-lam", "thien-co-thanh"],
    two: { hp: 10 },
    four: { when: { on: "every", sec: 10 }, acts: [{ do: "heal", pct: 5 }], fx: "healing-bloom" },
  },
  {
    id: "bo-huyet-viem",
    name: "Huyết Viêm",
    short: "Viêm",
    element: "hoa",
    zones: ["hoa-diem-son", "huyet-hai", "phan-thien-co-tran", "quy-khu-tham-uyen"],
    two: { atk: 8 },
    four: {
      when: { on: "kills", count: 60 },
      acts: [
        { do: "blast", radius: 140, damage: 10, slowPct: 0, stunSec: 0 },
        { do: "might", pct: 40, sec: 6 },
      ],
      fx: "barrel-explosion",
    },
  },
  {
    id: "bo-huyen-bang",
    name: "Huyền Băng",
    short: "Băng",
    element: "thuy",
    zones: ["han-bang-coc", "cuu-u-minh-phu", "hon-don-hai", "kien-moc-than-khu"],
    two: { armor: 25 },
    four: {
      when: { on: "hurt", sec: 10 },
      acts: [
        { do: "shield", pct: 15, sec: 5 },
        { do: "blast", radius: 130, damage: 2, slowPct: 60, stunSec: 0 },
      ],
      fx: "freeze",
    },
  },
  {
    id: "bo-long-lan",
    name: "Long Lân",
    short: "Long",
    element: "tho",
    zones: ["co-chien-truong", "van-kiem-trung", "thien-quang-dien", "thai-co-sa-mac"],
    two: { hp: 5, atk: 5 },
    four: {
      when: { on: "low", below: 0.5, sec: 30 },
      acts: [
        { do: "shield", pct: 30, sec: 8 },
        { do: "might", pct: 50, sec: 8 },
      ],
      fx: "rage",
    },
  },
  {
    id: "bo-tu-loi",
    name: "Tử Lôi",
    short: "Lôi",
    element: "kim",
    zones: ["loi-vuc", "hu-khong-loan-luu", "thien-kiep-dai", "con-luan-thien-mon"],
    two: { critDmg: 10 },
    four: {
      when: { on: "every", sec: 4 },
      acts: [{ do: "strike", count: 5, radius: 60, damage: 10, slowPct: 0 }],
      fx: "thunderclap",
    },
  },
];
