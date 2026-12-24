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

describe("hiệu ứng pixelfx", () => {
  it("dùng đủ mọi hiệu ứng có trong bộ", () => {
    const dir = join(ROOT, "node_modules", "pixelfx", "src", "fx");
    const all = walk(dir)
      .map((p) => p.slice(dir.length + 1).replaceAll("\\", "/"))
      .filter((p) => /^[a-z]+\/[a-z][a-z-]*\.js$/.test(p) && !p.endsWith("index.js"))
      .map((p) => p.slice(0, -3));
    const have = new Set(FX_MANIFEST.map((f) => f.id));
    expect(all.length).toBeGreaterThanOrEqual(244);
    expect(all.filter((id) => !have.has(id))).toEqual([]);
  });

  it("file nào xuất ra cũng có chỗ dùng trong game", () => {
    const manifests = /(fx-manifest|attack-arts-fx|proc-arts-fx|world-fx|ui-fx)\.ts$/;
    const src = [
      ...walk(join(ROOT, "packages", "shared", "src")).filter((p) => !manifests.test(p)),
      ...walk(join(HERE, "..", "src")),
    ]
      .filter((p) => /\.tsx?$/.test(p))
      .map((p) => readFileSync(p, "utf8"))
      .join("\n");
    const idle = FX_MANIFEST.filter(
      (f) => !src.includes(`"${f.key}"`) && !src.includes(`/fx/${f.key}.`),
    );
    expect(idle.map((f) => f.key)).toEqual([]);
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
