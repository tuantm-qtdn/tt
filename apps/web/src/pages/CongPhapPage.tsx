import {
  breakResources,
  type CharacterRow,
  type ElementId,
  GAME_DATA,
  type QualityId,
  TECHNIQUES_BY_ZONE,
  RARE_GROUPS,
  RARE_HARD_MULT,
  RARE_NAMES,
  RARE_SCROLLS,
  rareBooks,
  TECHNIQUE_RULES,
  techniqueLayerCost,
  type TechniqueKind,
  type TechniqueResult,
  type TechniqueView,
  computeStats,
  techniquePath,
  techniqueTitle,
  startingSkills,
  statsInputOf,
  RUN_RULES,
} from "@tt/shared";
import { skillOrigin } from "../game/skill-origin.ts";
import { type ReactNode, useState } from "react";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { useInventory } from "../api/inventory.ts";
import { useSelectedRow } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { Price, Section } from "../components/ui/Kit.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { Screen } from "../components/ui/Screen.tsx";
import { TabRow } from "../components/ui/TabRow.tsx";
import { SkillIcon } from "../components/ui/SheetIcon.tsx";
import {
  BookFrame,
  BookRow,
  type Have,
  BreakButton,
  BreakView,
  LayerButton,
  LayerView,
  type PathId,
  type TechniqueActs,
  TechniqueHead,
  UnknownRow,
} from "./CongPhapParts.tsx";
import {
  type Book,
  booksOf,
  canAdvance,
  kindLabel,
  layerText,
  qualityOf,
  shortEffect,
  type Slot,
  slotsOf,
  techniqueDef,
} from "./cong-phap-text.ts";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const nameOf = (id: string) => techniqueDef(id)?.name ?? id;

type Tab = "dung" | "kho";

/**
 * Màn Công pháp (mục 1.6, 2.7): tám ô nói rõ dùng để làm gì, bấm ô nào thì chọn quyển cho ô đó.
 * Học, lắp, thay đều làm ngay tại chỗ chọn, không phải chuyển thẻ.
 */
export function CongPhapPage() {
  const player = usePlayer();
  const me = useSelectedRow(player);
  const { act } = useGame();
  const [tab, setTab] = useState<Tab>("dung");
  const [slotId, setSlotId] = useState<string | null>(null);
  const [bookId, setBookId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  if (!player) return null;

  const root = me.spiritRoot?.elements ?? [];
  const have = breakResources(player);
  const slots = slotsOf(player, me);
  const { books, spare } = booksOf(player, root);
  const fresh = books.filter((b) => b.scroll).length;
  const slot = slots.find((s) => s.id === slotId) ?? null;
  const book = books.find((b) => b.t.id === bookId) ?? null;

  const run = (job: () => Promise<string>, close = true) => {
    setBusy(true);
    setMsg(null);
    job()
      .then((text) => {
        setMsg({ text });
        if (!close) return;
        setSlotId(null);
        setBookId(null);
      })
      .catch((e: unknown) => setMsg({ text: errText(e), bad: true }))
      .finally(() => setBusy(false));
  };
  const call = (id: string, what: "unequip" | "main" | "upgrade") =>
    act<TechniqueResult>(`/techniques/${id}/${what}`, { characterId: me.id });
  const learn = (techniqueId: string, quality: QualityId) =>
    act<TechniqueResult>("/techniques/learn", { techniqueId, quality });

  /** Đưa một quyển vào đúng ô này: chưa học thì học luôn, ô đang có quyển khác thì thay. */
  const use = (b: Book, s: Slot) =>
    run(async () => {
      if (!b.known && b.scroll) await learn(b.t.id, b.scroll);
      // Chiêu phụ đưa lên chiêu chính: hai quyển đổi vai, không quyển nào phải ra.
      if (me.techniques.includes(b.t.id)) await call(b.t.id, "main");
      else
        await act<TechniqueResult>(`/techniques/${b.t.id}/equip`, {
          characterId: me.id,
          ...(s.worn ? { replace: s.worn.techniqueId } : {}),
        });
      return `${b.t.name} đã vào ô ${s.name}, trận sau có hiệu lực.`;
    });
  const learnOnly = (b: Book) =>
    run(async () => {
      if (b.scroll) await learn(b.t.id, b.scroll);
      return b.known ? `${b.t.name} đã nâng phẩm.` : `Đã học ${b.t.name}.`;
    });
  const upgrade = (id: string) =>
    run(async () => {
      const r = await call(id, "upgrade");
      return `${nameOf(id)} lên tầng ${r.technique.layer}.`;
    }, false);
  const actsFor = (id: string): TechniqueActs => ({
    upgrade: () => upgrade(id),
    breakUp: (path) =>
      run(async () => {
        const r = await act<TechniqueResult>(`/techniques/${id}/breakthrough`, { path });
        return `${nameOf(id)} đột phá thành công: ${techniqueTitle(r.technique)}.`;
      }, false),
    switchPath: (path) =>
      run(async () => {
        await act<TechniqueResult>(`/techniques/${id}/path`, { path });
        const kind = techniqueDef(id)?.kind;
        return `${nameOf(id)} đã đổi sang ${kind ? techniquePath(kind, path)?.name : ""}.`;
      }, false),
  });
  const remove = (id: string) =>
    run(async () => {
      await call(id, "unequip");
      return `Đã bỏ ${nameOf(id)} ra khỏi ô.`;
    });

  const note = msg ? (
    <p
      role="status"
      className={`m-0 text-lg leading-tight ${msg.bad ? "text-[#ff8f85]" : "text-jade"}`}
    >
      {msg.text}
    </p>
  ) : null;

  const worn = slots.flatMap((s) => (s.worn ? [s.worn] : []));
  const plan = upgradePlan(worn, have.insight);
  const upgradeAll = () =>
    run(async () => {
      for (const id of plan.ids) await call(id, "upgrade");
      return `Đã lên tầng ${plan.ids.length} quyển, tốn ${plan.cost.toLocaleString("vi-VN")} Ngộ đạo.`;
    });
  const learnAll = (list: readonly Book[]) =>
    run(async () => {
      for (const b of list) if (b.scroll) await learn(b.t.id, b.scroll);
      return `Đã học ${list.length} quyển.`;
    });

  return (
    <Screen>
      <h1 className="sr-only">Công pháp</h1>
      <TabRow<Tab>
        label="Xem"
        tabs={[
          { id: "dung", name: "Đang dùng" },
          { id: "kho", name: "Kho quyển", waiting: fresh },
        ]}
        value={tab}
        onChange={(id) => {
          setTab(id);
          setMsg(null);
        }}
      />

      {slot || book ? null : note}

      {tab === "dung" ? (
        <>
          <Board
            slots={slots}
            books={books}
            worn={me.techniques}
            spiritRoot={root}
            have={have}
            onPick={(id) => {
              setMsg(null);
              setSlotId(id);
            }}
          />
          <div className="mt-auto flex shrink-0 flex-col gap-2">
            {plan.ids.length > 0 ? (
              <div className="px-inset flex items-center gap-2 py-1.5 pl-3 pr-1.5 text-lg leading-tight">
                <span className="min-w-0 flex-1">
                  {plan.ids.length} quyển lên tầng được, tốn{" "}
                  <Price cost={{ "ngo-dao": plan.cost }} />
                </span>
                <Button variant="gold" className="px-3!" disabled={busy} onClick={upgradeAll}>
                  Lên hết
                </Button>
              </div>
            ) : null}
            <StartKit player={player} me={me} />
          </div>
        </>
      ) : (
        <Library
          books={books}
          spare={spare}
          worn={me.techniques}
          spiritRoot={root}
          busy={busy}
          onLearn={learnOnly}
          onLearnAll={learnAll}
          onOpen={(id) => {
            setMsg(null);
            setBookId(id);
          }}
        />
      )}

      {slot ? (
        <BookSheet
          key={slot.id}
          title={slot.worn ? nameOf(slot.worn.techniqueId) : slot.name}
          view={slot.worn}
          known={slot.worn !== null}
          book={books.find((b) => b.t.id === slot.worn?.techniqueId) ?? null}
          swap={
            <SwapList
              slot={slot}
              books={books}
              worn={me.techniques}
              spiritRoot={root}
              busy={busy}
              onUse={(b) => use(b, slot)}
            />
          }
          spiritRoot={root}
          have={have}
          busy={busy}
          note={note}
          acts={slot.worn ? actsFor(slot.worn.techniqueId) : null}
          onQuality={learnOnly}
          onRemove={slot.worn ? () => remove(slot.worn?.techniqueId ?? "") : undefined}
          onClose={() => setSlotId(null)}
        />
      ) : null}

      {book ? (
        <BookSheet
          key={book.t.id}
          title={book.t.name}
          view={book.view}
          known={book.known}
          book={book}
          spiritRoot={root}
          have={have}
          busy={busy}
          note={note}
          acts={book.known ? actsFor(book.t.id) : null}
          onQuality={learnOnly}
          onRemove={me.techniques.includes(book.t.id) ? () => remove(book.t.id) : undefined}
          place={
            me.techniques.includes(book.t.id) ? null : (
              <PlaceButtons
                book={book}
                slots={slots}
                busy={busy}
                onUse={(s) => use(book, s)}
                onLearn={() => learnOnly(book)}
              />
            )
          }
          onClose={() => setBookId(null)}
        />
      ) : null}
    </Screen>
  );
}

/** Các quyển lên thêm một tầng được với số Ngộ đạo đang có, rẻ trước để lên được nhiều quyển nhất. */
export function upgradePlan(
  worn: readonly TechniqueView[],
  insight: number,
): { ids: string[]; cost: number } {
  const list = worn
    .filter((t) => t.layer < TECHNIQUE_RULES.maxLayer)
    .map((t) => ({ id: t.techniqueId, cost: techniqueLayerCost(t.layer, t.quality, t.mastery) }))
    .sort((a, b) => a.cost - b.cost);
  const ids: string[] = [];
  let cost = 0;
  for (const x of list) {
    if (cost + x.cost > insight) break;
    ids.push(x.id);
    cost += x.cost;
  }
  return { ids, cost };
}

type SheetTab = "tang" | "dot-pha" | "doi";

/** Bảng của một quyển hoặc một ô: chia thẻ Lên tầng, Đột phá, Đổi quyển để không phải cuộn dài. */
function BookSheet({
  title,
  view,
  known,
  book,
  swap,
  place,
  spiritRoot,
  have,
  busy,
  note,
  acts,
  onQuality,
  onRemove,
  onClose,
}: {
  title: string;
  /** null là ô còn trống. */
  view: TechniqueView | null;
  known: boolean;
  book: Book | null;
  swap?: ReactNode;
  place?: ReactNode;
  spiritRoot: readonly ElementId[];
  have: Have;
  busy: boolean;
  note: ReactNode;
  acts: TechniqueActs | null;
  onQuality: (b: Book) => void;
  onRemove?: (() => void) | undefined;
  onClose: () => void;
}) {
  const top = view !== null && view.layer >= TECHNIQUE_RULES.maxLayer;
  const [tab, setTab] = useState<SheetTab>(top ? "dot-pha" : "tang");
  const [pick, setPick] = useState<PathId | null>(null);
  const tabs: { id: SheetTab; name: string }[] = [
    { id: "tang", name: "Lên tầng" },
    { id: "dot-pha", name: "Đột phá" },
    ...(swap ? [{ id: "doi" as const, name: "Đổi quyển" }] : []),
  ];
  const removeButton = onRemove ? (
    <Button className="min-h-14 px-1!" disabled={busy} onClick={onRemove}>
      Tháo
    </Button>
  ) : null;
  const main =
    !view || !acts ? null : tab === "tang" ? (
      <LayerButton t={view} have={have} busy={busy} onClick={acts.upgrade} />
    ) : tab === "dot-pha" ? (
      <BreakButton t={view} have={have} busy={busy} pick={pick} acts={acts} />
    ) : null;
  return (
    <Modal
      open
      title={title}
      onClose={onClose}
      footer={
        note || main || (!known && place) ? (
          <>
            {note}
            {main ? (
              <div className={removeButton ? "grid grid-cols-[1fr_2fr] gap-2" : "grid"}>
                {removeButton}
                {main}
              </div>
            ) : null}
            {known ? null : place}
          </>
        ) : null
      }
    >
      <div className="flex flex-col gap-2.5 text-lg">
        {!view ? (
          swap
        ) : (
          <>
            <TechniqueHead t={view} spiritRoot={spiritRoot} />
            {known ? <TabRow label="Mục" tabs={tabs} value={tab} onChange={setTab} /> : null}
            {!known || tab === "tang" ? (
              <>
                <LayerView t={view} spiritRoot={spiritRoot} known={known} />
                {known && book?.scroll ? (
                  <Button variant="primary" disabled={busy} onClick={() => onQuality(book)}>
                    Nâng phẩm bằng bí tịch đang có
                  </Button>
                ) : null}
                {known ? place : null}
              </>
            ) : tab === "dot-pha" && acts ? (
              <BreakView
                t={view}
                spiritRoot={spiritRoot}
                have={have}
                busy={busy}
                acts={acts}
                pick={pick}
                onPick={setPick}
              />
            ) : (
              swap
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

/** Tám ô xếp theo việc chúng làm trong trận. */
function Board({
  slots,
  books,
  worn,
  spiritRoot,
  have,
  onPick,
}: {
  slots: readonly Slot[];
  books: readonly Book[];
  worn: readonly string[];
  spiritRoot: readonly ElementId[];
  have: Have;
  onPick: (id: string) => void;
}) {
  return (
    <section
      aria-label="Đang dùng"
      className="grid shrink-0 grid-cols-2 gap-1.5 pad:gap-3 ngang:gap-2"
    >
      {slots.map((s) => {
        const wide = s.main || s.kind === "tam-phap";
        const spare = books.filter((b) => b.t.kind === s.kind && !worn.includes(b.t.id));
        const up = s.worn ? canAdvance(s.worn, have) : false;
        return (
          <button
            key={s.id}
            type="button"
            aria-haspopup="dialog"
            onClick={() => onPick(s.id)}
            className={`px-btn relative flex min-h-[74px] pad:min-h-[104px]! ngang:min-h-[74px]! pad:px-4 min-w-0 items-center gap-2 px-2 pb-1.5 pt-1 text-left leading-tight ${
              wide ? "col-span-2" : ""
            } ${s.main ? "min-h-[88px] bg-on [--px-c:var(--color-gold)]" : s.worn ? "bg-panel" : "bg-panel-2"}`}
          >
            {s.worn ? (
              <BookFrame id={s.worn.techniqueId} quality={s.worn.quality} zoom={s.main ? 2 : 1} />
            ) : (
              <span className="grid size-10 shrink-0 place-items-center border-2 border-dashed border-line text-3xl leading-none text-muted">
                +
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block text-base leading-none text-muted">
                {s.name}
                {s.worn && wide ? ` · ${layerText(s.worn)}` : ""}
              </span>
              {s.worn ? (
                <>
                  <span
                    className={`mt-0.5 line-clamp-2 leading-none ${s.main ? "text-xl" : "text-lg"}`}
                    style={{ color: qualityOf(s.worn.quality)?.color }}
                  >
                    {nameOf(s.worn.techniqueId)}
                  </span>
                  {wide ? (
                    <span className="mt-0.5 line-clamp-2 text-base leading-tight">
                      {shortEffect(s.worn, spiritRoot)}
                    </span>
                  ) : null}
                </>
              ) : (
                <span
                  className={`mt-0.5 block text-lg leading-none ${spare.length > 0 ? "text-jade" : "text-muted"}`}
                >
                  {spare.length === 0
                    ? "chưa có"
                    : wide
                      ? `Chọn (${spare.length} quyển)`
                      : `Chọn (${spare.length})`}
                </span>
              )}
            </span>
            {s.worn && (up || !wide) ? (
              <span
                className={`absolute right-1.5 top-1 whitespace-nowrap text-base leading-none ${up ? "text-jade" : "text-muted"}`}
              >
                {wide ? null : (
                  <span className="max-[380px]:hidden">
                    {s.worn.rank > 0 ? layerText(s.worn) : `t.${s.worn.layer}`}
                  </span>
                )}
                {up ? (
                  <span role="img" aria-label="lên tầng hoặc đột phá được">
                    {" "}
                    ▲
                  </span>
                ) : null}
              </span>
            ) : null}
          </button>
        );
      })}
    </section>
  );
}

/** Các quyển lắp được vào ô này, thay cho quyển đang lắp nếu có. */
function SwapList({
  slot,
  books,
  worn,
  spiritRoot,
  busy,
  onUse,
}: {
  slot: Slot;
  books: readonly Book[];
  worn: readonly string[];
  spiritRoot: readonly ElementId[];
  busy: boolean;
  onUse: (b: Book) => void;
}) {
  const now = slot.worn;
  // Chiêu phụ đang lắp vẫn đưa lên làm chiêu chính được.
  const others = books.filter(
    (b) =>
      b.t.kind === slot.kind &&
      b.t.id !== now?.techniqueId &&
      (slot.main || !worn.includes(b.t.id)),
  );
  return (
    <section aria-label="Chọn quyển" className="flex flex-col gap-2">
      <p className="m-0 text-base leading-tight text-muted">
        {slot.name}: {slot.note.toLowerCase()}.
      </p>
      {others.length === 0 ? (
        <p className="m-0 leading-tight text-muted">
          {now ? "Chưa có quyển nào khác cho ô này." : "Chưa có quyển nào cho ô này."} Hạ boss chắc
          chắn rơi bí tịch, tinh anh thỉnh thoảng rơi.
        </p>
      ) : null}
      {others.map((b) => (
        <BookRow
          key={b.t.id}
          book={b}
          spiritRoot={spiritRoot}
          tag={worn.includes(b.t.id) ? "đang là chiêu phụ" : undefined}
          action={
            <Button
              variant="primary"
              className="px-3! text-lg"
              disabled={busy}
              onClick={() => onUse(b)}
            >
              {b.known ? (now ? "Đổi" : "Lắp") : now ? "Học, đổi" : "Học, lắp"}
            </Button>
          }
        />
      ))}
    </section>
  );
}

/** Lắp quyển mở từ Kho: lắp vào ô nào thì nút nói rõ ô đó. */
function PlaceButtons({
  book,
  slots,
  busy,
  onUse,
  onLearn,
}: {
  book: Book;
  slots: readonly Slot[];
  busy: boolean;
  onUse: (s: Slot) => void;
  onLearn: () => void;
}) {
  const mine = slots.filter((s) => s.kind === book.t.kind);
  // Ô trống lên trước; nhiều ô trống cùng tên thì một nút là đủ.
  const empty = mine.filter((s) => !s.worn);
  const targets = [
    ...empty.filter((s, i) => empty.findIndex((x) => x.name === s.name) === i),
    ...mine.filter((s) => s.worn && (s.main || empty.length === 0)),
  ];
  const verb = book.known ? "Lắp" : "Học và lắp";
  return (
    <div className="flex flex-col gap-2">
      {targets.map((s) => (
        <Button
          key={s.id}
          variant={s.worn ? "secondary" : "primary"}
          disabled={busy}
          onClick={() => onUse(s)}
          className="min-h-12 px-2! leading-tight"
          sub={s.worn ? `thay ${nameOf(s.worn.techniqueId)}` : undefined}
        >
          {verb} vào ô {s.name}
        </Button>
      ))}
      {book.known ? null : (
        <Button className="min-h-12" disabled={busy} onClick={onLearn}>
          Chỉ học, chưa lắp
        </Button>
      )}
    </div>
  );
}

const CHIPS: readonly { id: TechniqueKind | ""; name: string; full: string }[] = [
  { id: "", name: "Tất cả", full: "Tất cả" },
  { id: "cong-kich", name: "Chiêu", full: kindLabel("cong-kich") },
  { id: "tam-phap", name: "Tâm", full: kindLabel("tam-phap") },
  { id: "than-phap", name: "Thân", full: kindLabel("than-phap") },
  { id: "ho-the", name: "Hộ thể", full: kindLabel("ho-the") },
  { id: "bi-thuat", name: "Bí", full: kindLabel("bi-thuat") },
];

/** Mọi quyển trong một danh sách: mới nhặt, đã học, và chưa có thì rơi ở đâu. */
function Library({
  books,
  spare,
  worn,
  spiritRoot,
  busy,
  onLearn,
  onLearnAll,
  onOpen,
}: {
  books: readonly Book[];
  spare: number;
  worn: readonly string[];
  spiritRoot: readonly ElementId[];
  busy: boolean;
  onLearn: (b: Book) => void;
  onLearnAll: (list: readonly Book[]) => void;
  onOpen: (id: string) => void;
}) {
  const [kind, setKind] = useState<TechniqueKind | "">("");
  const fits = (k: TechniqueKind | undefined) => !kind || k === kind;
  const list = books.filter((b) => fits(b.t.kind));
  const fresh = list.filter((b) => b.scroll);
  const known = list.filter((b) => b.known && !b.scroll);
  const zones = [...GAME_DATA.zones]
    .sort((a, b) => a.tier - b.tier)
    .flatMap((z) => {
      const ids = (TECHNIQUES_BY_ZONE[z.id] ?? []).filter(
        (id) =>
          fits(techniqueDef(id)?.kind) &&
          !techniqueDef(id)?.rare &&
          !books.some((b) => b.t.id === id),
      );
      return ids.length > 0 ? [{ z, ids }] : [];
    });
  const rare = RARE_GROUPS.flatMap((g) => {
    const left = rareBooks(g).filter((t) => fits(t.kind) && !books.some((b) => b.t.id === t.id));
    return left.length > 0 ? [{ g, left }] : [];
  });
  return (
    <>
      <div role="group" aria-label="Lọc theo loại" className="flex shrink-0 gap-1">
        {CHIPS.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-label={c.full}
            aria-pressed={kind === c.id}
            onClick={() => setKind(c.id)}
            className={`px-frame min-h-11 flex-auto whitespace-nowrap px-1 text-lg leading-none ${
              kind === c.id ? "bg-on text-gold [--px-c:var(--color-gold)]" : "bg-panel"
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>
      {fresh.length > 0 ? (
        <section
          aria-label="Mới nhặt"
          className="flex flex-col gap-2 pad:grid pad:grid-cols-2 pad:[&>:first-child]:col-span-2"
        >
          <Section title={`Mới nhặt · ${fresh.length}`}>
            {fresh.length > 1 ? (
              <Button
                variant="primary"
                className="px-3! text-lg"
                disabled={busy}
                onClick={() => onLearnAll(fresh)}
              >
                Học cả {fresh.length}
              </Button>
            ) : null}
          </Section>
          {fresh.map((b) => (
            <BookRow
              key={b.t.id}
              book={b}
              spiritRoot={spiritRoot}
              onOpen={() => onOpen(b.t.id)}
              action={
                <Button
                  variant="primary"
                  className="px-3 text-lg"
                  disabled={busy}
                  onClick={() => onLearn(b)}
                >
                  {b.known ? "Nâng phẩm" : "Học"}
                </Button>
              }
            />
          ))}
        </section>
      ) : null}
      <section
        aria-label="Đã học"
        className="flex flex-col gap-2 pad:grid pad:grid-cols-2 pad:[&>:first-child]:col-span-2"
      >
        <Section title={`Đã học · ${known.length}`} />
        {known.length === 0 ? (
          <p className="m-0 text-lg text-muted">Chưa có. Hạ boss chắc chắn rơi bí tịch.</p>
        ) : null}
        {known.map((b) => (
          <BookRow
            key={b.t.id}
            book={b}
            spiritRoot={spiritRoot}
            tag={worn.includes(b.t.id) ? "đang lắp" : undefined}
            onOpen={() => onOpen(b.t.id)}
          />
        ))}
      </section>
      {spare > 0 ? (
        <p className="m-0 text-base text-muted">
          Còn {spare} bí tịch trùng: quyển đã có ở phẩm bằng hoặc cao hơn nên học không thêm gì.
        </p>
      ) : null}
      {zones.length > 0 ? (
        <section aria-label="Chưa có" className="flex flex-col gap-1">
          <Section title="Chưa có, rơi ở đâu" />
          <p className="m-0 text-base text-muted">
            Tới giới nào thì quyển của giới đó bắt đầu rơi, và rơi tiếp ở mọi giới sau.
          </p>
          {zones.map(({ z, ids }) => (
            <details key={z.id} className="px-frame bg-panel-2">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between px-2 text-lg [&::-webkit-details-marker]:hidden">
                {z.name}
                <span className="text-base text-muted">{ids.length} quyển ▾</span>
              </summary>
              <div className="flex flex-col gap-2 p-2">
                {ids.map((id) => (
                  <UnknownRow key={id} id={id} spiritRoot={spiritRoot} />
                ))}
              </div>
            </details>
          ))}
        </section>
      ) : null}
      {rare.length > 0 ? (
        <section aria-label="Vô cùng hiếm" className="flex flex-col gap-1">
          <Section title="Vô cùng hiếm" />
          <p className="m-0 text-base text-muted">
            Chỉ boss giới cuối rơi. Từ Thiên phạt tỉ lệ gấp {RARE_HARD_MULT}.
          </p>
          {rare.map(({ g, left }) => (
            <details key={g} className="px-frame bg-panel-2">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between px-2 text-lg [&::-webkit-details-marker]:hidden">
                {RARE_NAMES[g]}, từ giới {RARE_SCROLLS[g].tier}
                <span className="text-base text-muted">{left.length} quyển ▾</span>
              </summary>
              <div className="flex flex-col gap-2 p-2">
                <p className="m-0 text-base text-muted">
                  Trung bình {RARE_SCROLLS[g].average} lần hạ boss được một quyển, chậm nhất là lần
                  thứ {RARE_SCROLLS[g].pity}.
                </p>
                {left.map((t) => (
                  <UnknownRow key={t.id} id={t.id} spiritRoot={spiritRoot} />
                ))}
              </div>
            </details>
          ))}
        </section>
      ) : null}
    </>
  );
}

/** Dải nhỏ cuối màn: vào trận đã có sẵn những gì, kể cả chiêu của tu sĩ. */
function StartKit({ player, me }: { player: Player; me: CharacterRow }) {
  const { items } = useInventory();
  const [open, setOpen] = useState(false);
  const character = GAME_DATA.characters.find((c) => c.id === me.id);
  if (!character) return null;
  const gear = (items ?? []).filter((i) => i.equippedBy === me.id);
  const stats = computeStats(statsInputOf(player, me.id, gear), GAME_DATA);
  const actives = startingSkills(character.startSkill, stats);
  const passives = stats.secrets.flatMap((s) =>
    s.kind === "passive" ? [{ id: s.passive, level: s.level }] : [],
  );
  const nameOfSkill = (id: string) =>
    [...GAME_DATA.activeSkills, ...GAME_DATA.passiveSkills].find((s) => s.id === id)?.name ?? id;
  const originOf = (id: string) => {
    const from = skillOrigin(id, character.startSkill, stats);
    return from ? ` · ${from}` : "";
  };
  const count = actives.length + passives.length;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="px-btn flex min-h-11 items-center gap-1.5 bg-panel px-2.5 pb-0.5 text-lg leading-none"
      >
        <span className="flex-1 whitespace-nowrap text-left">Vào trận có sẵn {count} chiêu</span>
        {[...actives, ...passives].slice(0, 4).map((s) => (
          <SkillIcon key={s.id} skill={s.id} />
        ))}
        <span className="text-gold">›</span>
      </button>
      <Modal open={open} title="Vào trận có sẵn" onClose={() => setOpen(false)}>
        <div className="flex flex-col gap-2">
          {[...actives, ...passives].map((s) => (
            <div key={s.id} className="flex items-center gap-2 text-lg leading-none">
              <SkillIcon skill={s.id} />
              {nameOfSkill(s.id)}
              <span className="text-muted">
                cấp {s.level}
                {originOf(s.id)}
              </span>
            </div>
          ))}
          <p className="m-0 text-base text-muted">
            Trong trận còn chọn thêm {RUN_RULES.maxActiveSkills} thần thông,{" "}
            {RUN_RULES.maxPassiveSkills - passives.length} bị động, một trong hai chiêu phụ đang lắp
            và chiêu của pháp bảo đang mặc.
          </p>
        </div>
      </Modal>
    </>
  );
}
