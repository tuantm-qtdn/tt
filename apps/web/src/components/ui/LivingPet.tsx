import { PETS } from "@tt/shared";
import { useEffect, useState } from "react";
import { assetUrl } from "../../asset.ts";
import {
  beatFrame,
  firstBeat,
  hops,
  nextBeat,
  type Side,
  spotX,
  TICK,
  yardOf,
} from "../../game/home-pet.ts";
import { PET_COLUMNS, PET_FRAME, PET_LOOKS, PET_SHEET, petFrame } from "../../game/pet-anim.ts";
import { reducedMotion } from "./Fx.tsx";

const ROWS = Object.keys(PET_LOOKS).length;

/** Linh sủng tự đi lại quanh giữa khung cha; chân chạm đáy của chính nó. Chỉ để ngắm. */
export function LivingPet({
  pet,
  zoom,
  owner,
  width,
  side,
  roam,
  bottom,
}: {
  pet: string;
  zoom: number;
  /** Cỡ phóng của tu sĩ đứng giữa. */
  owner: number;
  /** Bề ngang khung cha. */
  width: number;
  side: Side;
  /** Được sang cả bên kia tu sĩ. */
  roam: boolean;
  bottom: number;
}) {
  const key = PETS.find((p) => p.id === pet)?.sprite ?? pet;
  const [beat, setBeat] = useState(() => firstBeat(side));
  const [tick, setTick] = useState(0);
  const yard = yardOf(width, zoom, owner);
  const { inner, left, right } = yard;

  useEffect(() => {
    if (reducedMotion()) return;
    const frames = window.setInterval(() => setTick((t) => t + 1), TICK[beat.act]);
    const next = window.setTimeout(() => {
      setTick(0);
      setBeat(nextBeat(beat, { inner, left, right }, zoom, roam));
    }, beat.ms);
    return () => {
      clearInterval(frames);
      clearTimeout(next);
    };
  }, [beat, inner, left, right, zoom, roam]);

  const hop = hops(key);
  const frame = petFrame(key, ...beatFrame(beat.act, hop, tick));
  if (frame < 0) return null;
  const { w, h, ox, oy } = PET_FRAME;
  const size = 32 * zoom;
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute left-1/2 block"
      style={{
        bottom,
        width: size,
        height: size,
        marginLeft: -size / 2,
        transform: `translateX(${Math.round(spotX(beat, yard))}px)`,
        transition: beat.act === "walk" ? `transform ${beat.ms}ms linear` : undefined,
      }}
    >
      <span
        className={`absolute block ${beat.act === "play" && hop ? "linh-sung-nhay" : ""}`}
        style={{ left: -ox * zoom, top: -oy * zoom, width: w * zoom, height: h * zoom }}
      >
        <span
          className="block size-full"
          style={{
            // Hình gốc quay mặt sang trái.
            transform: beat.right ? "scaleX(-1)" : undefined,
            backgroundImage: `url(${assetUrl(`sprites/${PET_SHEET}.webp`)})`,
            backgroundSize: `${PET_COLUMNS * w * zoom}px ${ROWS * h * zoom}px`,
            backgroundPosition: `-${(frame % PET_COLUMNS) * w * zoom}px -${Math.floor(frame / PET_COLUMNS) * h * zoom}px`,
            imageRendering: "pixelated",
          }}
        />
      </span>
    </span>
  );
}
