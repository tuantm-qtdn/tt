import { useEffect, useRef } from "react";
import { assetUrl } from "../../asset.ts";

/** Lưới khung của /fx/chest-open.webp (chest-open.json), 30 khung mỗi giây. */
const FRAME = { w: 176, h: 112, columns: 10, rows: 14 };
/** Bỏ đoạn rương đứng yên ở đầu và đoạn rương tan biến ở cuối; dừng ở khung rương mở, vàng đã rơi. */
const FROM = 12;
const TO = 62;
const FRAME_MS = 33;
const ZOOM = 2;
/** Phần trống phía trên khung hình, pixel gốc; cắt bớt cho bảng gọn. */
const CROP_TOP = 32;

export const CHEST_FX = assetUrl("fx/chest-open.webp");

const position = (frame: number) =>
  `-${(frame % FRAME.columns) * FRAME.w * ZOOM}px -${(Math.floor(frame / FRAME.columns) * FRAME.h + CROP_TOP) * ZOOM}px`;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Hiệu ứng mở rương của pixelfx, chạy bằng ảnh nền nên không cần tải Phaser. `skip` nhảy tới khung
 * cuối; `onDone` gọi một lần khi tới khung cuối.
 */
export function ChestOpening({ skip, onDone }: { skip: boolean; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const show = (frame: number) => {
      el.style.backgroundPosition = position(frame);
    };
    if (skip || reducedMotion()) {
      show(TO);
      done.current();
      return;
    }
    const start = performance.now();
    let id = requestAnimationFrame(function step(now) {
      const frame = Math.min(TO, FROM + Math.max(0, Math.floor((now - start) / FRAME_MS)));
      show(frame);
      if (frame < TO) id = requestAnimationFrame(step);
      else done.current();
    });
    return () => cancelAnimationFrame(id);
  }, [skip]);

  return (
    <div
      ref={ref}
      aria-hidden
      className="mx-auto max-w-full shrink-0"
      style={{
        width: FRAME.w * ZOOM,
        height: (FRAME.h - CROP_TOP) * ZOOM,
        backgroundImage: `url(${CHEST_FX})`,
        backgroundSize: `${FRAME.w * FRAME.columns * ZOOM}px ${FRAME.h * FRAME.rows * ZOOM}px`,
        backgroundPosition: position(FROM),
        imageRendering: "pixelated",
      }}
    />
  );
}
