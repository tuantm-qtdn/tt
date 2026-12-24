import { HERBS, RECIPES } from "../data/alchemy.ts";
import { TECHNIQUES } from "../data/techniques.ts";
import { scrollTechnique } from "./techniques.ts";

/** Tên hiển thị của một mã trong kho chồng: đan, thảo dược, bí tịch công pháp. */
export function stackName(code: string): string {
  const pill = RECIPES.find((p) => p.id === code);
  if (pill) return pill.name;
  const herb = HERBS.find((h) => h.id === code);
  if (herb) return herb.name;
  const t = scrollTechnique(code);
  const tech = t ? TECHNIQUES.find((x) => x.id === t) : undefined;
  if (tech) return `Bí tịch ${tech.name}`;
  return code;
}
