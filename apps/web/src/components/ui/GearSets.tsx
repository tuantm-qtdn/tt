import {
  GAME_DATA,
  GEAR_SLOTS,
  GEAR_ELEMENT,
  gearElementBonus,
  type GearSet,
  type GearTemplate,
  type ItemView,
  QUALITIES,
  RUN_REWARDS,
  SET_FOUR,
  setOf,
  setPieces,
  wornSets,
  ZONE_LADDER,
} from "@tt/shared";
import { setSteps, setZones } from "../../pages/gear-set-text.ts";
import { ElementTag, elementOf } from "./Affinity.tsx";
import { Modal } from "./Modal.tsx";
import { PixelIcon } from "./PixelIcon.tsx";
import { Segmented } from "./Segmented.tsx";
import { ItemIcon } from "./SheetIcon.tsx";

const COLOR: Readonly<Record<string, string>> = {
  "bo-thanh-ngoc": "#6ee7a8",
  "bo-huyet-viem": "#ff9a8b",
  "bo-huyen-bang": "#8fd3ff",
  "bo-long-lan": "#ffd97a",
  "bo-tu-loi": "#d3a8ff",
};
export const setColor = (id: string): string => COLOR[id] ?? "var(--color-text)";

/** Chữ ngắn ở góc ô đồ cho biết món thuộc bộ nào; đồ lẻ thì không có. */
export function SetTag({ templateId }: { templateId: string }) {
  const set = setOf(templateId, GAME_DATA);
  if (!set) return null;
  return (
    <span
      className="absolute left-0 top-0 bg-ink/85 px-0.5 text-base leading-[14px]"
      style={{ color: setColor(set.id) }}
    >
      {set.short}
    </span>
  );
}

const tierOf = (i: ItemView) => QUALITIES.find((q) => q.id === i.quality)?.tier ?? 0;

interface PieceState {
  readonly piece: GearTemplate;
  /** Món đang mặc, hoặc món tốt nhất còn lại trong kho. */
  readonly item: ItemView | null;
  readonly state: "worn" | "bag" | "other" | "missing";
}

/** Bốn món của bộ: đang mặc, nằm trong túi, tu sĩ khác mặc, hay chưa có. */
function piecesOf(set: GearSet, items: readonly ItemView[], characterId: string): PieceState[] {
  return setPieces(set.id, GAME_DATA).map((piece) => {
    const mine = items
      .filter((i) => i.templateId === piece.id)
      .sort((a, b) => b.itemLevel - a.itemLevel || tierOf(b) - tierOf(a));
    const worn = mine.find((i) => i.equippedBy === characterId);
    if (worn) return { piece, item: worn, state: "worn" };
    const spare = mine.find((i) => !i.equippedBy);
    if (spare) return { piece, item: spare, state: "bag" };
    const other = mine[0];
    return other ? { piece, item: other, state: "other" } : { piece, item: null, state: "missing" };
  });
}

/** Một dòng nói bộ đang cho gì và cần gì nữa. */
function progressText(set: GearSet, pieces: readonly PieceState[]): string {
  const count = pieces.filter((p) => p.state === "worn").length;
  const two = setSteps(set)[0];
  if (count >= SET_FOUR) return `Đủ bộ: ${two?.text}, và hiệu ứng 4 món`;
  const names = (state: PieceState["state"]) =>
    pieces.filter((p) => p.state === state).map((p) => p.piece.name);
  const now = two && count >= two.need ? `${two.text}. ` : `Đủ 2 món: ${two?.text}. `;
  const bag = names("bag");
  const lack = [...names("missing"), ...names("other")];
  return (
    now +
    [
      bag.length > 0 ? `Trong túi có ${bag.join(", ")}` : "",
      lack.length > 0 ? `Còn thiếu ${lack.join(", ")}` : "",
    ]
      .filter(Boolean)
      .join(". ")
  );
}

/** Đồ cùng hệ tu sĩ: đang có mấy món, cộng bao nhiêu, đi đâu để săn. */
export function ElementGearNote({
  worn,
  characterId,
}: {
  worn: readonly ItemView[];
  characterId: string;
}) {
  const own = elementOf(characterId);
  if (!own) return null;
  const { pieces, atkPct } = gearElementBonus(worn, own);
  const zones = ZONE_LADDER.filter((z) => z.element === own).map((z) => z.name);
  return (
    <section aria-label="Đồ cùng hệ" className="px-frame flex flex-col gap-1 bg-panel p-2">
      <h2 className="m-0 flex items-center justify-between text-xl font-normal leading-none">
        <span>
          Đồ hệ <ElementTag id={own} /> {pieces}/{GEAR_ELEMENT.maxPieces}
        </span>
        <span className={atkPct > 0 ? "text-jade" : "text-muted"}>Công +{atkPct}%</span>
      </h2>
      <p className="m-0 text-base leading-tight text-muted">
        Mỗi món cùng hệ tu sĩ: Công +{GEAR_ELEMENT.atkPct}%. Đồ có hệ rất hiếm, dễ ra hệ này nhất ở{" "}
        {zones.join(", ")}.
      </p>
    </section>
  );
}

/** Các bộ đang mặc dở, ngay dưới hình nhân: bốn hình nhỏ, món thiếu là bóng đen. */
export function GearSetPanel({
  items,
  characterId,
  onOpen,
}: {
  items: readonly ItemView[];
  characterId: string;
  onOpen: (setId: string) => void;
}) {
  const sets = wornSets(
    items.filter((i) => i.equippedBy === characterId),
    GAME_DATA,
  );
  return (
    <section aria-label="Bộ trang bị" className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <h2 className="m-0 text-xl font-normal leading-none text-gold">Bộ trang bị</h2>
        <button
          type="button"
          className="min-h-11 bg-transparent px-1 text-lg text-muted"
          onClick={() => onOpen(sets[0]?.set.id ?? GAME_DATA.gearSets[0]?.id ?? "")}
        >
          Xem cả {GAME_DATA.gearSets.length} bộ ›
        </button>
      </div>
      {sets.length === 0 ? (
        <p className="m-0 text-lg leading-tight text-muted">
          Chưa mặc món nào thuộc bộ. Mặc đủ 2 hoặc 4 món cùng bộ thì có thêm hiệu ứng.
        </p>
      ) : null}
      {sets.map(({ set, count }) => {
        const pieces = piecesOf(set, items, characterId);
        return (
          <button
            key={set.id}
            type="button"
            onClick={() => onOpen(set.id)}
            className="px-frame flex flex-col gap-1 bg-panel p-2 text-left"
          >
            <span className="flex w-full items-center gap-1.5">
              <span
                className="min-w-0 flex-1 text-xl leading-none"
                style={{ color: setColor(set.id) }}
              >
                {set.name}{" "}
                <span className="whitespace-nowrap text-text">
                  {count}/{SET_FOUR}
                </span>
              </span>
              {pieces.map((p) => (
                <PieceIcon key={p.piece.id} {...p} />
              ))}
            </span>
            <span className="text-base leading-tight text-muted">{progressText(set, pieces)}</span>
          </button>
        );
      })}
    </section>
  );
}

function PieceIcon({ piece, state }: PieceState) {
  return (
    <span
      className={`relative grid size-9 shrink-0 place-items-center ${
        state === "worn" ? "bg-on" : "border-2 border-dashed border-line bg-ink"
      }`}
    >
      <span
        className={
          state === "worn" ? "" : state === "bag" ? "opacity-60" : "opacity-25 brightness-0 invert"
        }
      >
        <ItemIcon item={piece.id} />
      </span>
      {state === "bag" ? (
        <span className="absolute -bottom-0.5 -right-0.5 bg-ink text-jade">
          <PixelIcon name="up" size={12} />
        </span>
      ) : null}
    </span>
  );
}

/** Hai mốc hiệu ứng; mốc đã đạt sáng lên. */
export function SetSteps({ set, count }: { set: GearSet; count: number }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0 leading-tight">
      {setSteps(set).map((s) => {
        const on = count >= s.need;
        return (
          <li key={s.need} className={`flex gap-2 ${on ? "text-jade" : "text-muted"}`}>
            <span className="shrink-0 whitespace-nowrap">{s.need} món</span>
            <span>{s.text}</span>
          </li>
        );
      })}
    </ul>
  );
}

const slotName = (s: string) => GEAR_SLOTS.find((x) => x.id === s)?.name ?? s;

/** Chi tiết từng bộ: hiệu ứng, bốn món và chỗ rơi. */
export function GearSetModal({
  setId,
  items,
  characterId,
  onSet,
  onItem,
  onClose,
}: {
  setId: string;
  items: readonly ItemView[];
  characterId: string;
  onSet: (id: string) => void;
  onItem: (itemId: string) => void;
  onClose: () => void;
}) {
  const set = GAME_DATA.gearSets.find((s) => s.id === setId);
  if (!set) return null;
  const pieces = piecesOf(set, items, characterId);
  const count = pieces.filter((p) => p.state === "worn").length;
  const status = (p: PieceState) => {
    switch (p.state) {
      case "worn":
        return "Đang mặc";
      case "bag":
        return "Trong túi";
      case "other":
        return `${GAME_DATA.characters.find((c) => c.id === p.item?.equippedBy)?.name} mặc`;
      case "missing":
        return "Chưa có";
    }
  };
  return (
    <Modal open title={`Bộ ${set.name}`} onClose={onClose}>
      <div className="flex flex-col gap-3 text-lg">
        <Segmented
          label="Chọn bộ"
          options={GAME_DATA.gearSets.map((s) => [s.id, s.short] as const)}
          value={setId}
          onChange={onSet}
        />
        <section aria-label="Hiệu ứng" className="px-inset flex flex-col gap-1.5 p-2">
          <h3 className="m-0 text-xl font-normal leading-none text-gold">
            Đang mặc {count}/{SET_FOUR}
          </h3>
          <SetSteps set={set} count={count} />
        </section>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {pieces.map((p) => {
            const body = (
              <>
                <PieceIcon {...p} />
                <span className="min-w-0 flex-1 leading-tight">
                  {p.piece.name}
                  <span className="block text-base leading-none text-muted">
                    {slotName(p.piece.slot)}
                  </span>
                </span>
                <span
                  className={`whitespace-nowrap ${
                    p.state === "worn"
                      ? "text-gold"
                      : p.state === "bag"
                        ? "text-jade"
                        : "text-muted"
                  }`}
                >
                  {status(p)}
                  {p.item ? " ›" : ""}
                </span>
              </>
            );
            const cls = "flex min-h-11 w-full items-center gap-2 bg-panel-2 px-2 py-1 text-left";
            return (
              <li key={p.piece.id}>
                {p.item ? (
                  <button type="button" className={cls} onClick={() => onItem(p.item?.id ?? "")}>
                    {body}
                  </button>
                ) : (
                  <div className={cls}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
        <p className="m-0 leading-tight">
          <span className="text-gold">Rơi ở:</span> {setZones(set)}.
        </p>
        <p className="m-0 text-base leading-tight text-muted">
          Khoảng {Math.round(RUN_REWARDS.gear.setChance * 100)}% trang bị rơi ở các giới này là món
          của bộ. Rương trang bị ở Bảo Các ra bộ của giới cao nhất đã phá đảo.
        </p>
      </div>
    </Modal>
  );
}
