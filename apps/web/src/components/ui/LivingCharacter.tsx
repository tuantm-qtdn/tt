import type { Look } from "@tt/shared";
import { useEffect, useState } from "react";
import { dollAnim, dollFrames } from "../../game/doll-anim.ts";
import { reducedMotion } from "./Fx.tsx";
import { WornCharacter } from "./WornCharacter.tsx";

/** Tu sĩ cử động như trong trận; đổi `hit` là ra đòn một lần. */
export function LivingCharacter({
  character,
  look,
  hit = 0,
  zoom,
}: {
  character: string;
  look: Pick<Look, "robe" | "weapon" | "wing">;
  hit?: number;
  zoom: number;
}) {
  const [f, setF] = useState(0);
  useEffect(() => {
    if (reducedMotion()) return;
    const idle = dollFrames(character, "idle");
    const attack = dollFrames(character, "attack");
    let i = 0;
    let t = 0;
    const rest = () => {
      setF(idle[i++ % idle.length] ?? 0);
      t = window.setTimeout(rest, 1000 / dollAnim(character, "idle").fps);
    };
    // Chậm hơn trong trận để nhìn rõ.
    const strike = () => {
      if (i >= attack.length) {
        i = 0;
        rest();
        return;
      }
      setF(attack[i++] ?? 0);
      t = window.setTimeout(strike, 110);
    };
    if (hit) strike();
    else rest();
    return () => clearTimeout(t);
  }, [character, hit]);
  return <WornCharacter character={character} look={look} frame={f} zoom={zoom} />;
}
