import { ELEMENTS, GAME_DATA, type ItemView, QUALITIES, setOf } from "@tt/shared";
import { SetTag } from "./GearSets.tsx";
import { CharacterIcon, ItemIcon, SmallIcon } from "./SheetIcon.tsx";
import { PixelIcon } from "./PixelIcon.tsx";
import { Shine } from "./Shine.tsx";

export interface ItemCellProps {
  item: ItemView;
  onClick: () => void;
  /** Mặc món này thì lực chiến tăng. */
  better?: boolean;
  /** Hình to, cho ô từ 60 px. */
  large?: boolean;
}

/** Mặt món đồ: nền và viền theo phẩm, góc trên hiện tên bộ và cường hóa, góc dưới trái hiện hệ. */
export function ItemFace({ item, large = false }: { item: ItemView; large?: boolean }) {
  const color = QUALITIES.find((x) => x.id === item.quality)?.color;
  return (
    <span
      className="px-frame relative grid aspect-square w-full place-items-center"
      style={{
        ["--px-c" as string]: color,
        backgroundColor: `color-mix(in srgb, ${color} 16%, var(--color-panel-2))`,
      }}
    >
      <ItemIcon item={item.templateId} zoom={large ? 1.5 : 1} />
      <Shine quality={item.quality} seed={String(item.id)} />
      <SetTag templateId={item.templateId} />
      {item.element ? (
        <span className="absolute bottom-0 left-0 grid bg-ink/85">
          <SmallIcon icon={`he-${item.element}`} />
        </span>
      ) : null}
      {item.enhanceLevel > 0 ? (
        <span className="absolute right-0.5 top-0 text-lg leading-none text-gold [text-shadow:1px_1px_#000,-1px_0_#000]">
          +{item.enhanceLevel}
        </span>
      ) : null}
    </span>
  );
}

/** Chân dung nhỏ của tu sĩ đang mặc món đồ, cắt lấy phần đầu. */
export const WearerBadge = ({ character }: { character: string }) => (
  <span className="px-frame grid size-7 place-items-center overflow-hidden bg-ink [--px-c:var(--color-jade)]">
    <span className="h-5 w-6 overflow-hidden">
      <span className="-ml-1 block">
        <CharacterIcon character={character} />
      </span>
    </span>
  </span>
);

/** Ô trang bị vuông bấm được: thêm khóa, mũi tên tốt hơn, chân dung tu sĩ khác đang mặc. */
export function ItemCell({ item, onClick, better = false, large = false }: ItemCellProps) {
  const q = QUALITIES.find((x) => x.id === item.quality);
  const name = GAME_DATA.gearTemplates.find((t) => t.id === item.templateId)?.name;
  const wearer = GAME_DATA.characters.find((c) => c.id === item.equippedBy);
  const set = setOf(item.templateId, GAME_DATA);
  const element = ELEMENTS.find((e) => e.id === item.element);
  // Chừa chỗ cho hình hệ ở góc dưới trái.
  const shift = element ? "translate-x-4" : "";
  const notes = [
    q?.name,
    element ? `hệ ${element.name}` : "",
    set ? `bộ ${set.name}` : "",
    item.enhanceLevel ? `+${item.enhanceLevel}` : "",
    wearer ? `${wearer.name} đang mặc` : "",
    item.locked ? "đã khóa" : "",
    better ? "tốt hơn đồ đang mặc" : "",
  ].filter(Boolean);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${name ?? item.templateId}, ${notes.join(", ")}`}
      className="relative"
    >
      <span className={wearer ? "block brightness-[.55]" : "block"}>
        <ItemFace item={item} large={large} />
      </span>
      {wearer ? (
        <span className={`absolute bottom-0 left-0 ${shift}`}>
          <WearerBadge character={wearer.id} />
        </span>
      ) : item.locked ? (
        <span className={`absolute bottom-0.5 left-0.5 text-gold ${shift}`}>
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
