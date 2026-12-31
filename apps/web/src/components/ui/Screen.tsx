import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { assetUrl } from "../../asset.ts";
import { homeScene } from "../../game/sprite-manifest.ts";

/**
 * Màn ngang chia hai cột: khung cha mang `SPLIT` chừa cột phải rộng `--cot-phai` cho nội dung, khung
 * lớn (cảnh, sơ đồ) mang `STAGE` hoặc `STAGE_FLUSH` thì ra chiếm trọn phần bên trái. Điện thoại và
 * iPad dọc vẫn là một cột, không đổi gì.
 */
export const SPLIT = "ngang:relative ngang:pl-[calc(100%-var(--cot-phai))]";
export const STAGE =
  "ngang:absolute! ngang:inset-y-3 ngang:left-3 ngang:right-[calc(var(--cot-phai)+2px)] ngang:m-0!";
/** Như `STAGE` nhưng tràn sát mép, cho màn không chừa lề. */
export const STAGE_FLUSH =
  "ngang:absolute! ngang:inset-y-0 ngang:left-0 ngang:right-[var(--cot-phai)] ngang:border-r-2 ngang:border-line";

/** Bề ngang từ đây trở lên thì cảnh vẽ theo cỡ iPad. */
const BIG = 500;

/**
 * Độ phóng cảnh động phủ để phủ kín khung lớn trên iPad, theo nửa bước cho pixel đều. Khung cỡ điện
 * thoại thì giữ nguyên `base`.
 */
export function useSceneZoom<T extends HTMLElement>(
  base: number,
): { ref: RefObject<T | null>; zoom: number; big: boolean } {
  const ref = useRef<T>(null);
  const [zoom, setZoom] = useState(base);
  const [big, setBig] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const wide = el.clientWidth >= BIG;
      setBig(wide);
      setZoom(wide ? coverZoom(el.clientWidth, el.clientHeight, base) : base);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, [base]);
  return { ref, zoom, big };
}

/** Cảnh gốc 160×112 phóng tới khi phủ kín khung, không nhỏ hơn `min`. */
export const coverZoom = (width: number, height: number, min: number): number =>
  Math.max(min, Math.ceil(Math.max(width / 160, height / 112) * 2) / 2);

/**
 * Màn vừa khít phần giữa thanh trên và thanh dưới, không phải cuộn. Máy quá thấp để chứa hết thì
 * khung ngoài vẫn cuộn được, không mất nút nào.
 */
export const Screen = ({ children, split = false }: { children: ReactNode; split?: boolean }) => (
  <div
    className={`flex h-full flex-col gap-2 px-3 pt-3 ${split ? "ngang:relative ngang:pl-[calc(100%-var(--cot-phai)+12px)]" : ""}`}
  >
    {children}
  </div>
);

/** Như `Screen` nhưng tràn sát mép màn và sát thanh dưới, không chừa lề (khung ngoài chừa `--day` ở đáy). */
export const FullScreen = ({
  children,
  className = "",
  split = false,
}: {
  children: ReactNode;
  className?: string;
  split?: boolean;
}) => (
  <div
    className={`-mb-[var(--day)] flex h-[calc(100%+var(--day))] flex-col ${split ? SPLIT : ""} ${className}`}
  >
    {children}
  </div>
);

/** Ảnh nền động phủ cao 112, đài cho tu sĩ đứng ở hàng 83, tức cách đáy chừng này. */
export const SCENE_FLOOR = 112 - 83;

/** Nền động phủ mờ cho khung lớn của linh sủng. `x` là chỗ bắt đầu cắt ảnh, `k` phóng thêm cho khung lớn. */
export const hallStyle = (x: number, k = 1): CSSProperties => ({
  backgroundImage: `linear-gradient(#0a0d14c4, #0a0d14c4), url(${assetUrl("sprites/scene-dong-phu.webp")})`,
  backgroundSize: `auto, ${1536 * k}px ${384 * k}px`,
  backgroundPosition: `0 0, ${x * k}px ${k > 1 ? "center" : "-100px"}`,
  imageRendering: "pixelated",
});

/** Nền động phủ riêng của tu sĩ, ảnh gốc 160×112. `dim` làm tối bớt để chữ đặt trên nền dễ đọc. */
export const homeStyle = (characterId: string, zoom = 3, dim = "0a0d1400"): CSSProperties => ({
  backgroundColor: "var(--color-ink)",
  backgroundImage: `linear-gradient(#${dim}, #${dim}), url(${assetUrl(`sprites/${homeScene(characterId)}.webp`)})`,
  backgroundSize: `auto, ${160 * zoom}px ${112 * zoom}px`,
  backgroundPosition: "center",
  backgroundRepeat: "no-repeat",
  imageRendering: "pixelated",
});

/** Nút có hình ở trên, chữ ở dưới; `badge` là số việc đang chờ. */
export function IconButton({
  icon,
  label,
  badge = 0,
  disabled,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  badge?: number;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={badge > 0 ? `${label}, ${badge} việc đang chờ` : label}
      disabled={disabled}
      onClick={onClick}
      className="px-btn relative flex h-[66px] min-w-0 flex-col items-center justify-center gap-1 whitespace-nowrap bg-panel pb-0.5 text-base leading-none tracking-[-0.5px] disabled:opacity-40"
    >
      {icon}
      {label}
      {badge > 0 ? (
        <span className="absolute -right-1 -top-1 min-w-5 bg-cinnabar px-1 text-center text-base leading-5 text-[#fff4d6]">
          {badge > 99 ? "99+" : badge}
        </span>
      ) : null}
    </button>
  );
}

/** Nút "i" mở phần giải thích, để màn chính chỉ còn thứ cần bấm. */
export const InfoButton = ({
  label,
  onClick,
  className = "",
}: {
  label: string;
  onClick: () => void;
  className?: string;
}) => (
  <button
    type="button"
    aria-label={label}
    aria-haspopup="dialog"
    onClick={onClick}
    className={`px-btn grid size-11 shrink-0 place-items-center bg-panel text-2xl leading-none ${className}`}
  >
    i
  </button>
);
