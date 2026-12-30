import type { CSSProperties, ReactNode } from "react";
import { assetUrl } from "../../asset.ts";
import { homeScene } from "../../game/sprite-manifest.ts";

/**
 * Màn vừa khít phần giữa thanh trên và thanh dưới, không phải cuộn. Máy quá thấp để chứa hết thì
 * khung ngoài vẫn cuộn được, không mất nút nào.
 */
export const Screen = ({ children }: { children: ReactNode }) => (
  <div className="flex h-full flex-col gap-2 px-3 pt-3">{children}</div>
);

/** Như `Screen` nhưng tràn sát mép màn và sát thanh dưới, không chừa lề (khung ngoài chừa `--day` ở đáy). */
export const FullScreen = ({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) => (
  <div className={`-mb-[var(--day)] flex h-[calc(100%+var(--day))] flex-col ${className}`}>
    {children}
  </div>
);

/** Nền động phủ mờ cho khung lớn của linh sủng. `x` là chỗ bắt đầu cắt ảnh. */
export const hallStyle = (x: number): CSSProperties => ({
  backgroundImage: `linear-gradient(#0a0d14c4, #0a0d14c4), url(${assetUrl("sprites/scene-dong-phu.webp")})`,
  backgroundSize: "auto, 1536px 384px",
  backgroundPosition: `0 0, ${x}px -100px`,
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
