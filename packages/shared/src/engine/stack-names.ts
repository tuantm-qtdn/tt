import { HERBS } from "../data/alchemy.ts";
import { BREAKTHROUGH_PILLS } from "../data/realms.ts";
import { TECHNIQUES } from "../data/techniques.ts";
import { PET_EGG } from "../data/pets.ts";
import { sparePet } from "./pets.ts";
import { scrollTechnique } from "./techniques.ts";

/** Tên hiển thị của một mã trong kho chồng: đan đột phá, thảo dược, bí tịch công pháp. */
export function stackName(code: string): string {
  const pill = BREAKTHROUGH_PILLS.find((p) => p.id === code);
  if (pill) return pill.name;
  const herb = HERBS.find((h) => h.id === code);
  if (herb) return herb.name;
  if (code === PET_EGG) return "Trứng linh thú";
  const spare = sparePet(code);
  if (spare) return `${spare.name} (con trùng)`;
  const t = scrollTechnique(code);
  const tech = t ? TECHNIQUES.find((x) => x.id === t) : undefined;
  if (tech) return `Bí tịch ${tech.name}`;
  return code;
}
