import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const PUBLIC = fileURLToPath(new URL("../public/", import.meta.url));

/** Hash nội dung của mọi hình và tiếng trong public, theo đường dẫn như "sprites/items.png". */
export function assetVersions(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const dir of ["audio", "fx", "sprites"])
    for (const f of readdirSync(PUBLIC + dir, { recursive: true, withFileTypes: true })) {
      if (!f.isFile() || f.name.endsWith(".md")) continue;
      const path = `${f.parentPath}/${f.name}`;
      const key = path.slice(PUBLIC.length).replaceAll("\\", "/");
      out[key] = createHash("sha256").update(readFileSync(path)).digest("hex").slice(0, 8);
    }
  return out;
}

/**
 * Đưa hash vào bản build: web gắn vào địa chỉ file (src/asset.ts), server đọc asset-versions.json để
 * biết địa chỉ nào được cache lâu.
 */
export function assetVersionsPlugin(): Plugin {
  const versions = assetVersions();
  return {
    name: "tt-asset-versions",
    apply: "build",
    config: () => ({ define: { __ASSET_VERSIONS__: JSON.stringify(versions) } }),
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "asset-versions.json",
        source: JSON.stringify(versions),
      });
    },
  };
}
