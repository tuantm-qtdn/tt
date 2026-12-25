import type { Look } from "@tt/shared";
import { assetUrl } from "../../asset.ts";
import { DOLL_FRAME } from "../../game/doll-anim.ts";
import { lookSheet, WING, wingTexture } from "../../game/outfit-art.ts";

/** Tu sĩ với ngoại trang đang mặc. Chiếm chỗ 32×32 như CharacterIcon; vũ khí dài và cánh được tràn ra ngoài. */
export function WornCharacter({
  character,
  look,
  frame = 0,
  zoom = 1,
}: {
  character: string;
  look: Pick<Look, "robe" | "weapon" | "wing">;
  frame?: number;
  zoom?: 1 | 2 | 3 | 4;
}) {
  const { w, h, ox, oy } = DOLL_FRAME;
  return (
    <span
      aria-hidden
      className="pointer-events-none relative inline-block shrink-0"
      style={{ width: 32 * zoom, height: 32 * zoom }}
    >
      {look.wing ? (
        <span
          className="canh absolute block"
          style={{
            left: WING.ox * zoom,
            top: WING.oy * zoom,
            width: WING.w * zoom,
            height: WING.h * zoom,
            backgroundImage: `url(${assetUrl(`sprites/${wingTexture(look.wing)}.png`)})`,
            backgroundSize: "100% 100%",
            imageRendering: "pixelated",
          }}
        />
      ) : null}
      <span
        className="absolute block"
        style={{
          left: -ox * zoom,
          top: -oy * zoom,
          width: w * zoom,
          height: h * zoom,
          backgroundImage: `url(${assetUrl(`sprites/${lookSheet(character, look)}.png`)})`,
          backgroundSize: "auto 100%",
          backgroundPosition: `${-frame * w * zoom}px 0`,
          imageRendering: "pixelated",
        }}
      />
    </span>
  );
}
