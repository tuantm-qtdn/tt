import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { FX_MANIFEST, GAME_DATA } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { ZONE_WEATHER } from "../src/components/ui/Fx.tsx";
import { markOf, ZONE_DECOR } from "../src/game/world-fx.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..", "..");

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

/**
 * Cố ý không dùng: hình khoa học viễn tưởng (đĩa bay, lưới laser, hình chiếu) không hợp tu tiên, và
 * quả cầu sét tự trôi trong khung nên hình lệch khỏi chỗ trúng đòn.
 */
const UNFIT = [
  "lightning/ball-lightning",
  "scifi/hologram",
  "scifi/laser-grid",
  "scifi/tractor-beam",
];

describe("hiệu ứng pixelfx", () => {
  it("dùng đủ mọi hiệu ứng có trong bộ, trừ các hình cố ý bỏ", () => {
    const dir = join(ROOT, "node_modules", "pixelfx", "src", "fx");
    const all = walk(dir)
      .map((p) => p.slice(dir.length + 1).replaceAll("\\", "/"))
      .filter((p) => /^[a-z]+\/[a-z][a-z-]*\.js$/.test(p) && !p.endsWith("index.js"))
      .map((p) => p.slice(0, -3));
    const have = new Set(FX_MANIFEST.map((f) => f.id));
    expect(all.length).toBeGreaterThanOrEqual(244);
    expect(all.filter((id) => !have.has(id)).sort()).toEqual(UNFIT);
  });

  it("file nào xuất ra cũng có chỗ dùng trong game", () => {
    const manifests = /(fx-manifest|attack-arts-fx|proc-arts-fx|world-fx|ui-fx|own-fx)\.ts$/;
    const src = [
      ...walk(join(ROOT, "packages", "shared", "src")).filter((p) => !manifests.test(p)),
      ...walk(join(HERE, "..", "src")),
    ]
      .filter((p) => /\.tsx?$/.test(p))
      .map((p) => readFileSync(p, "utf8"))
      .join("\n");
    // Tên đòn nện của boss ghép theo hệ, test ở boss-moves.test.ts.
    const idle = FX_MANIFEST.filter(
      (f) =>
        !f.key.startsWith("boss-dap-") &&
        !src.includes(`"${f.key}"`) &&
        !src.includes(`/fx/${f.key}.`),
    );
    expect(idle.map((f) => f.key)).toEqual([]);
  });

  it("không có hai thần thông nào dùng chung hình đạn hay hình trúng đòn", () => {
    for (const part of ["body", "fx"] as const) {
      const users = new Map<string, string[]>();
      for (const s of GAME_DATA.activeSkills) {
        // Linh thú có hình riêng theo mã chiêu, `fx` của chúng không hiện trong trận.
        const key = s.kind === "summon" ? null : s[part];
        if (key) users.set(key, [...(users.get(key) ?? []), s.id]);
      }
      expect(
        [...users].filter(([, ids]) => ids.length > 1),
        part,
      ).toEqual([]);
    }
    // Đạn không có hình riêng sẽ rơi về hình chung theo hệ.
    const flying = GAME_DATA.activeSkills.filter((s) => s.kind === "homing" || s.kind === "arc");
    expect(flying.filter((s) => !s.body).map((s) => s.id)).toEqual([]);
  });

  it("dấu trạng thái, cảnh vật và thời tiết đều trỏ tới hiệu ứng có thật", () => {
    const keys = new Set(FX_MANIFEST.map((f) => f.key));
    const marks = GAME_DATA.activeSkills.flatMap((s) => markOf(s) ?? []);
    const decor = Object.values(ZONE_DECOR).flatMap((l) => l.map((d) => d.key));
    for (const k of [...marks, ...decor, ...Object.values(ZONE_WEATHER)])
      expect(keys.has(k), k).toBe(true);
    for (const z of GAME_DATA.zones) {
      expect(ZONE_DECOR[z.id], z.id).toBeDefined();
      expect(ZONE_WEATHER[z.id], z.id).toBeDefined();
    }
  });
});
