import { GAME_DATA, type ItemView, QUALITIES } from "@tt/shared";
import { ItemIcon } from "./SheetIcon.tsx";
import { PixelIcon } from "./PixelIcon.tsx";
import { Shine } from "./Shine.tsx";

export interface ItemCellProps {
  item: ItemView;
  onClick: () => void;
  /** Mặc món này thì lực chiến tăng. */
  better?: boolean;
  /** Hiện nhãn "mặc" (trong túi); ở bảng đang mặc thì thừa. */
  showWorn?: boolean;
  /** Hình to, cho ô từ 60 px. */
  large?: boolean;
}

/** Ô trang bị vuông: nền và viền theo phẩm, góc hiện cường hóa, khóa, đang mặc, mũi tên tốt hơn. */
export function ItemCell({
  item,
  onClick,
  better = false,
  showWorn = false,
  large = false,
}: ItemCellProps) {
  const q = QUALITIES.find((x) => x.id === item.quality);
  const name = GAME_DATA.gearTemplates.find((t) => t.id === item.templateId)?.name;
  const notes = [
    q?.name,
    item.enhanceLevel ? `+${item.enhanceLevel}` : "",
    item.equippedBy ? "đang mặc" : "",
    item.locked ? "đã khóa" : "",
    better ? "tốt hơn đồ đang mặc" : "",
  ].filter(Boolean);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${name ?? item.templateId}, ${notes.join(", ")}`}
      className="px-frame relative grid aspect-square place-items-center"
      style={{
        ["--px-c" as string]: q?.color,
        backgroundColor: `color-mix(in srgb, ${q?.color} 16%, var(--color-panel-2))`,
      }}
    >
      <ItemIcon item={item.templateId} zoom={large ? 1.5 : 1} />
      <Shine quality={item.quality} seed={String(item.id)} />
      {item.enhanceLevel > 0 ? (
        <span className="absolute right-0.5 top-0 text-lg leading-none text-gold [text-shadow:1px_1px_#000,-1px_0_#000]">
          +{item.enhanceLevel}
        </span>
      ) : null}
      {showWorn && item.equippedBy ? (
        <span className="absolute bottom-0 left-0 bg-jade px-1 text-base leading-[15px] text-jade-ink">
          mặc
        </span>
      ) : item.locked ? (
        <span className="absolute bottom-0.5 left-0.5 text-gold">
          <PixelIcon name="lock" size={16} />
        </span>
      ) : null}
      {better ? (
        <span className="absolute bottom-0.5 right-0.5 text-jade">
          <PixelIcon name="up" size={16} />
        </span>
      ) : null}
    </button>
  );
}
