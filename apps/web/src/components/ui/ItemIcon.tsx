import { ITEM_ARTS, ITEM_CELL, ITEM_COLUMNS, itemCell } from "../../game/item-manifest.ts";

const ROWS = Math.ceil(ITEM_ARTS.length / ITEM_COLUMNS);

interface ItemIconProps {
  /** Khóa trong item-manifest; với trang bị là mã mẫu. */
  item: string;
  label: string;
  /** Bội số nguyên để pixel không nhòe. */
  zoom?: 1 | 2 | 3;
}

/** Hình một vật phẩm, cắt từ lưới items.png. Khung phẩm chất do nơi dùng tự bọc ngoài. */
export function ItemIcon({ item, label, zoom = 1 }: ItemIconProps) {
  const cell = itemCell(item);
  if (!cell) return <span>{label}</span>;
  const size = ITEM_CELL * zoom;
  return (
    <span
      role="img"
      aria-label={label}
      className="inline-block shrink-0"
      style={{
        width: size,
        height: size,
        backgroundImage: "url(/sprites/items.png)",
        backgroundPosition: `-${cell.x * zoom}px -${cell.y * zoom}px`,
        backgroundSize: `${ITEM_COLUMNS * size}px ${ROWS * size}px`,
        imageRendering: "pixelated",
      }}
    />
  );
}
