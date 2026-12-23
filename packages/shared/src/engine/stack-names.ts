import { BREAKTHROUGH_PILLS } from "../data/realms.ts";
import { TECHNIQUES } from "../data/techniques.ts";
import { scrollTechnique } from "./techniques.ts";

/** Tên hiển thị của một mã trong kho chồng: đan đột phá, bí tịch công pháp. */
export function stackName(code: string): string {
  const pill = BREAKTHROUGH_PILLS.find((p) => p.id === code);
  if (pill) return pill.name;
  const t = scrollTechnique(code);
  const tech = t ? TECHNIQUES.find((x) => x.id === t) : undefined;
  if (tech) return `Bí tịch ${tech.name}`;
  return code;
}
