import { HERBS } from "../data/alchemy.ts";
import { TECHNIQUES } from "../data/techniques.ts";
import { PET_EGG } from "../data/pets.ts";
import { pillOf } from "./alchemy.ts";
import { sparePet } from "./pets.ts";
import { scrollTechnique } from "./techniques.ts";

/** Tên hiển thị của một mã trong kho chồng: đan, thảo dược, bí tịch công pháp. */
export function stackName(code: string): string {
  const pill = pillOf(code);
  if (pill) return pill.recipe.name + (pill.pattern ? " (đan văn)" : "");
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
