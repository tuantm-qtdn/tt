import { QUALITIES, type QualityId } from "@tt/shared";

/** Từ bậc này (Địa phẩm) khung mới lấp lánh; thấp hơn thì để yên cho đồ hiếm nổi bật. */
const SHINE_FROM_TIER = 4;

/** Chỗ các ngôi sao lóe lên, theo % khung; bậc càng cao dùng càng nhiều. */
const STARS = [
  { left: "20%", top: "24%" },
  { left: "74%", top: "62%" },
  { left: "70%", top: "20%" },
  { left: "26%", top: "72%" },
] as const;

/** Số sao: Địa phẩm chỉ có vệt sáng, mỗi bậc trên thêm sao. */
export const starCount = (tier: number): number =>
  tier <= SHINE_FROM_TIER ? 0 : Math.min(STARS.length, tier - SHINE_FROM_TIER + 1);

/**
 * Mọi animation dài bằng nhau (4,8 s trong index.css) và chỉ lệch nhau theo bước 0,4 s. Mỗi lần một
 * animation hết vòng trình duyệt phải tính lại style, nên để lệch tùy ý thì túi đầy tính lại mỗi
 * khung hình, còn theo lưới này chỉ vài lần một giây.
 */
const PHASES = 12;
const PHASE_SEC = 0.4;
const delay = (step: number): string => `${(-(step % PHASES) * PHASE_SEC).toFixed(1)}s`;

/** Pha cố định theo món, để cả túi không lóe cùng một lúc. */
function phase(seed: string): number {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % PHASES;
}

/**
 * Hiệu ứng lấp lánh trong khung vật phẩm phẩm cao. Đặt ngay sau hình, trước các nhãn góc;
 * khung bọc ngoài phải có `relative`.
 */
export function Shine({ quality, seed }: { quality: QualityId; seed: string }) {
  const q = QUALITIES.find((x) => x.id === quality);
  if (!q || q.tier < SHINE_FROM_TIER) return null;
  const p = phase(seed);
  return (
    <span
      aria-hidden
      className="shine"
      style={{ ["--shine-c" as string]: `color-mix(in srgb, ${q.color} 45%, #fff)` }}
    >
      <span className="shine-band" style={{ animationDelay: delay(p) }} />
      {Array.from({ length: starCount(q.tier) }, (_, i) => (
        <span
          key={i}
          className="shine-star"
          style={{ ...STARS[(p + i) % STARS.length], animationDelay: delay(p + 2 + i * 5) }}
        />
      ))}
    </span>
  );
}
