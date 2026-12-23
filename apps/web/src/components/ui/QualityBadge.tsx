import { QUALITIES, type QualityId } from "@tt/shared";

/** Nhãn phẩm chất; màu chỉ lấy từ QUALITIES trong shared. */
export function QualityBadge({ quality }: { quality: QualityId }) {
  const q = QUALITIES.find((x) => x.id === quality);
  if (!q) return null;
  return (
    <span
      className="px-frame inline-block bg-panel-2 px-2 text-lg leading-6"
      style={{ color: q.color, ["--px-c" as string]: q.color }}
    >
      {q.name}
    </span>
  );
}
