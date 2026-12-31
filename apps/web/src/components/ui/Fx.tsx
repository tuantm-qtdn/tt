import type { CombatElement } from "@tt/shared";
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from "react";
import { assetUrl } from "../../asset.ts";

/** Phần của file /fx/<khóa>.json mà giao diện cần. */
interface Sheet {
  fps: number;
  frames: number;
  columns: number;
  frameSize: [number, number];
}

const sheets = new Map<string, Promise<Sheet>>();

/** Đọc số đo một lần rồi giữ lại; lỗi mạng thì lần sau thử lại. */
function loadSheet(name: string): Promise<Sheet> {
  let p = sheets.get(name);
  if (!p) {
    p = Promise.all([
      fetch(assetUrl(`fx/${name}.json`)).then(
        (r) => r.json() as Promise<{ meta: { pixelfx: Sheet } }>,
      ),
      new Promise<void>((ok, fail) => {
        const img = new Image();
        img.onload = () => ok();
        img.onerror = () => fail(new Error(name));
        img.src = assetUrl(`fx/${name}.webp`);
      }),
    ]).then(([j]) => j.meta.pixelfx);
    p.catch(() => sheets.delete(name));
    sheets.set(name, p);
  }
  return p;
}

/** Nạp trước để hiệu ứng chạy đúng lúc cần. */
export function preloadFx(...names: string[]): void {
  if (reducedMotion()) return;
  for (const n of names) loadSheet(n).catch(() => undefined);
}

export const reducedMotion = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface FxProps {
  /** Khóa trong UI_FX. */
  name: string;
  zoom?: number;
  /** Lặp mãi; bỏ trống là chạy một lần rồi biến mất. */
  loop?: boolean;
  onDone?: () => void;
  className?: string;
  style?: CSSProperties;
  /** Phủ kín khung cha theo chiều lớn hơn; xoay dọc khi khung cao hơn rộng. */
  cover?: boolean;
}

/**
 * Hiệu ứng pixelfx chạy bằng ảnh nền, không cần Phaser. Chỉ để trang trí nên trình đọc màn hình bỏ
 * qua; máy bật giảm chuyển động thì hiệu ứng lặp đứng yên, hiệu ứng một lần bỏ qua luôn.
 */
export function Fx({ name, zoom = 1, loop, onDone, className = "", style, cover }: FxProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [over, setOver] = useState(false);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    let live = true;
    const finish = () => {
      if (!live || loop) return;
      setOver(true);
      done.current?.();
    };
    if (!loop && reducedMotion()) {
      finish();
      return;
    }
    // jsdom và máy mất mạng không nạp được ảnh: coi như đã chạy xong.
    loadSheet(name).then((s) => live && setSheet(s), finish);
    return () => {
      live = false;
    };
  }, [name, loop]);

  useEffect(() => {
    const el = ref.current;
    if (!sheet || !el) return;
    const [w, h] = sheet.frameSize;
    let shown = -1;
    const show = (f: number) => {
      if (f === shown) return;
      shown = f;
      el.style.backgroundPosition = `-${(f % sheet.columns) * w}px -${Math.floor(f / sheet.columns) * h}px`;
    };
    if (cover) {
      const box = el.parentElement?.getBoundingClientRect();
      if (box) {
        const tall = box.height > box.width;
        const k = tall
          ? Math.max(box.height / w, box.width / h)
          : Math.max(box.width / w, box.height / h);
        el.style.transform = `translate(-50%, -50%) ${tall ? "rotate(90deg) " : ""}scale(${k})`;
      }
    }
    show(0);
    if (reducedMotion()) return;
    const start = performance.now();
    let id = requestAnimationFrame(function step(now) {
      const f = Math.max(0, Math.floor(((now - start) / 1000) * sheet.fps));
      if (!loop && f >= sheet.frames) {
        setOver(true);
        done.current?.();
        return;
      }
      show(f % sheet.frames);
      id = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [sheet, loop, cover]);

  if (!sheet || over) return null;
  const [w, h] = sheet.frameSize;
  return (
    <span
      ref={ref}
      aria-hidden
      className={`pointer-events-none block shrink-0 ${cover ? "absolute left-1/2 top-1/2" : ""} ${className}`}
      style={{
        width: w,
        height: h,
        backgroundImage: `url(${assetUrl(`fx/${name}.webp`)})`,
        imageRendering: "pixelated",
        ...(cover ? {} : { zoom }),
        ...style,
      }}
    />
  );
}

/** Thời tiết của từng giới, hiện ở màn chọn giới. */
export const ZONE_WEATHER: Readonly<Record<string, string>> = {
  "thanh-van-son": "cherry-blossoms",
  "van-doc-trach": "fog",
  "hoa-diem-son": "god-rays",
  "han-bang-coc": "blizzard",
  "co-chien-truong": "falling-leaves",
  "huyet-hai": "rain",
  "van-kiem-trung": "snow",
  "loi-vuc": "storm",
  "cuu-u-minh-phu": "fog",
  "hu-khong-loan-luu": "shooting-stars",
  "thai-hu-me-lam": "fireflies",
  "phan-thien-co-tran": "falling-leaves",
  "thien-kiep-dai": "clouds",
  "thai-co-sa-mac": "god-rays",
  "hon-don-hai": "aurora",
  "thien-quang-dien": "god-rays",
  "thien-co-thanh": "clouds",
  "quy-khu-tham-uyen": "rain",
  "kien-moc-than-khu": "cherry-blossoms",
  "con-luan-thien-mon": "clouds",
};

/** Cảnh trời ở Động phủ theo giờ trên máy. */
export const skyAt = (hour: number): string =>
  hour < 5
    ? "shooting-stars"
    : hour < 9
      ? "god-rays"
      : hour < 16
        ? "cherry-blossoms"
        : hour < 19
          ? "falling-leaves"
          : hour < 23
            ? "fireflies"
            : "shooting-stars";

const WEATHER_ZOOM = 1.36;

/** Lớp thời tiết phủ khung cha (khung phải có `relative` và cắt phần tràn). */
export function Weather({ name }: { name: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [zoom, setZoom] = useState(WEATHER_ZOOM);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    // Hiệu ứng rộng 320 px: khung iPad thì phóng thêm cho kín bề ngang.
    const fit = () => setZoom(Math.max(WEATHER_ZOOM, el.clientWidth / 316));
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    <span
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden opacity-80"
    >
      <Fx
        key={name}
        name={name}
        loop
        zoom={zoom}
        className="absolute bottom-0 left-1/2 -translate-x-1/2"
      />
    </span>
  );
}

/** Màn mở ra khi vào trận, theo hệ của giới; vài chế độ có kiểu riêng. */
const ENTER: Readonly<Record<CombatElement, string>> = {
  kim: "slash-wipe",
  moc: "iris",
  thuy: "pixel-dissolve",
  hoa: "burn-away",
  tho: "shatter-wipe",
  quang: "slash-wipe",
  am: "iris",
  "hon-don": "glitch-wipe",
};
export const enterWipe = (element: CombatElement, mode: string | undefined): string =>
  mode === "leo-thap" ? "blinds" : mode === "ngay" ? "glitch-wipe" : ENTER[element];

/** Màn khép lại khi hết trận; giữa hiệu ứng là lúc màn tối hẳn. */
export const EXIT_WIPE = {
  victory: "star-iris",
  dead: "crt-off",
  retreat: "diamond-wipe",
} as const;
/** Từ lúc bắt đầu khép tới lúc tối hẳn. */
export const EXIT_DARK_MS = 900;

export function Wipe({ name, onDone }: { name: string; onDone?: () => void }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      <Fx key={name} name={name} cover {...(onDone ? { onDone } : {})} />
    </span>
  );
}
