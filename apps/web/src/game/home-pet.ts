/** Linh sủng thong dong ở động phủ: đứng thở, ngoái nhìn, đi dạo quanh tu sĩ, chốc chốc nô đùa. */
import { PET_LOOKS, type PetAction } from "./pet-anim.ts";

/** Bên trái (-1) hay bên phải (1) tu sĩ. */
export type Side = -1 | 1;

export interface Beat {
  readonly act: "rest" | "walk" | "play";
  readonly side: Side;
  /** Chỗ đứng trong bên đó: 0 sát tu sĩ, 1 xa nhất. */
  readonly at: number;
  /** Quay mặt sang phải. */
  readonly right: boolean;
  readonly ms: number;
}

/** Khoảng đi được mỗi bên, tính bằng pixel màn hình từ giữa cảnh. */
export interface Yard {
  readonly inner: number;
  readonly left: number;
  readonly right: number;
}

/** Linh sủng rộng chừng này pixel hình gốc tính từ giữa. */
const HALF = 14;
/** Cột lối tắt bên trái cùng lề. Cột phải ngắn, kết thúc phía trên linh sủng. */
const RAIL = 82;

/** `width` là bề ngang cảnh, `zoom` và `owner` là cỡ phóng của linh sủng và tu sĩ. */
export function yardOf(width: number, zoom: number, owner: number): Yard {
  const inner = 10 * owner + 9 * zoom;
  const room = width / 2 - HALF * zoom;
  const far = Math.max(40 * zoom, inner + 16 * zoom);
  const fit = (free: number) => Math.min(far, Math.max(inner + 4 * zoom, free));
  return { inner, left: fit(room - RAIL), right: fit(room) };
}

const reach = (side: Side, yard: Yard): number => (side > 0 ? yard.right : yard.left) - yard.inner;

export const spotX = (b: Pick<Beat, "side" | "at">, yard: Yard): number =>
  b.side * (yard.inner + b.at * reach(b.side, yard));

/** Pixel hình gốc mỗi giây. */
const SPEED = 20;

export const firstBeat = (side: Side): Beat => ({
  act: "rest",
  side,
  at: 0.5,
  right: side < 0,
  ms: 1200 + (side > 0 ? 0 : 900),
});

/** Việc kế tiếp. `roam` là được sang bên kia tu sĩ; đi hai con thì mỗi con giữ một bên. */
export function nextBeat(
  now: Beat,
  yard: Yard,
  zoom: number,
  roam: boolean,
  random: () => number = Math.random,
): Beat {
  const rest: Beat = { ...now, act: "rest", ms: 1800 + random() * 2600 };
  if (now.act !== "rest") return rest;
  const pick = random();
  // Ngoái sang phía kia rồi đứng tiếp.
  if (pick < 0.2) return { ...rest, right: !now.right };
  if (pick < 0.45) return { ...now, act: "play", ms: PLAY_MS };
  // Bên đang đứng quá chật thì sang bên kia, không sang được thì nô đùa tại chỗ.
  const tight = reach(now.side, yard) < 8 * zoom;
  const cross = roam && (tight || random() < 0.4);
  if (tight && !cross) return { ...now, act: "play", ms: PLAY_MS };
  const side: Side = cross ? (now.side > 0 ? -1 : 1) : now.side;
  // Cùng bên thì đi hẳn sang nửa kia, khỏi nhích vài pixel.
  const at = cross ? random() : now.at < 0.5 ? 0.6 + random() * 0.4 : random() * 0.4;
  const dx = spotX({ side, at }, yard) - spotX(now, yard);
  return {
    act: "walk",
    side,
    at,
    right: dx > 0,
    ms: Math.max(300, (Math.abs(dx) / (SPEED * zoom)) * 1000),
  };
}

/** Hai cái nhảy, khớp với `.linh-sung-nhay` trong index.css. */
export const PLAY_MS = 840;

/** Con có chân thì nhảy cẫng; chim, rắn thì rướn mình đớp chơi. */
export const hops = (key: string): boolean => {
  const kind = PET_LOOKS[key]?.kind;
  return kind === "beast" || kind === "beetle";
};

/** Nhịp đổi khung (ms) của từng việc. */
export const TICK: Readonly<Record<Beat["act"], number>> = { rest: 260, walk: 95, play: 140 };

/** Khung thứ `i` của việc đang làm. */
export function beatFrame(act: Beat["act"], hop: boolean, i: number): [PetAction, number] {
  if (act === "rest") return ["idle", i];
  if (act === "walk" || hop) return ["run", i];
  const step = i % 3;
  return step === 0 ? ["windup", 0] : ["strike", step - 1];
}
