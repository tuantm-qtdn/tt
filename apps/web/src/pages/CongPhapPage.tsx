import {
  breakResources,
  type CharacterRow,
  type ElementId,
  GAME_DATA,
  type QualityId,
  TECHNIQUES_BY_ZONE,
  type TechniqueKind,
  type TechniqueResult,
  type TechniqueView,
  computeStats,
  techniquePath,
  techniqueTitle,
  startingSkills,
  statsInputOf,
} from "@tt/shared";
import { useState } from "react";
import { Link } from "react-router";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { useInventory } from "../api/inventory.ts";
import { useSelectedRow } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { CharacterPicker } from "../components/ui/CharacterPicker.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { SkillIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import {
  BookFrame,
  BookRow,
  type Have,
  type TechniqueActs,
  TechniqueInfo,
  UnknownRow,
} from "./CongPhapParts.tsx";
import {
  type Book,
  booksOf,
  canAdvance,
  kindLabel,
  layerText,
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

  return (
    <div className="flex flex-col gap-3 p-4">
      <header className="flex items-center justify-between">
        <h1 className="m-0 flex items-center gap-2 text-3xl text-gold">
          Công pháp
          <Link
            to="/huong-dan#cong-phap"
            aria-label="Hướng dẫn công pháp"
            className="px-frame grid size-8 place-items-center bg-panel text-xl text-muted no-underline"
          >
            ?
          </Link>
        </h1>
        <span className="flex items-center gap-1 text-lg">
          <SmallIcon icon="ngo-dao" />
          <span className="text-muted">Ngộ đạo</span> {have.insight.toLocaleString("vi-VN")}
        </span>
      </header>

      <CharacterPicker player={player} />

      <div role="group" aria-label="Xem" className="grid grid-cols-2 gap-1">
        {(
          [
            ["dung", "Đang dùng"],
            ["kho", "Kho quyển"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => {
              setTab(id);
              setMsg(null);
            }}
            className={`px-frame min-h-11 text-xl ${
              tab === id ? "bg-on text-gold [--px-c:var(--color-gold)]" : "bg-panel text-text"
            }`}
          >
            {label}
            {id === "kho" && fresh > 0 ? <span className="text-jade"> · {fresh} mới</span> : null}
          </button>
        ))}
      </div>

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
          <StartKit player={player} me={me} />
        </>
      ) : (
        <Library
          books={books}
          spare={spare}
          worn={me.techniques}
          spiritRoot={root}
          busy={busy}
          onLearn={learnOnly}
          onOpen={(id) => {
            setMsg(null);
            setBookId(id);
          }}
        />
      )}

      {slot ? (
        <Modal open title={slot.name} onClose={() => setSlotId(null)}>
          <SlotSheet
            slot={slot}
            books={books}
            worn={me.techniques}
            spiritRoot={root}
            have={have}
            busy={busy}
            note={note}
            onUse={(b) => use(b, slot)}
            actsFor={actsFor}
            onQuality={learnOnly}
            onRemove={remove}
          />
        </Modal>
      ) : null}

      {book ? (
        <Modal open title={book.t.name} onClose={() => setBookId(null)}>
          <div className="flex flex-col gap-3 text-lg">
            <TechniqueInfo
              t={book.view}
              spiritRoot={root}
              have={have}
              busy={busy}
              acts={book.known ? actsFor(book.t.id) : undefined}
            />
            {note}
            <BookActions
              book={book}
              slots={slots}
              worn={me.techniques}
              busy={busy}
              onUse={(s) => use(book, s)}
              onLearn={() => learnOnly(book)}
              onRemove={() => remove(book.t.id)}
            />
          </div>
        </Modal>
      ) : null}
    </div>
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
    <section aria-label="Đang dùng" className="grid grid-cols-2 gap-1.5">
      {slots.map((s) => {
        const wide = s.main || s.kind === "tam-phap";
        const spare = books.filter((b) => b.t.kind === s.kind && !worn.includes(b.t.id));
        const up = s.worn ? canAdvance(s.worn, have) : false;
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onPick(s.id)}
            className={`px-frame flex min-h-16 flex-col gap-1.5 p-2 text-left ${
              wide ? "col-span-2" : ""
            } ${s.main ? "bg-on [--px-c:var(--color-gold)]" : s.worn ? "bg-panel" : "bg-panel-2"}`}
          >
            <span className="flex w-full items-baseline justify-between gap-1 leading-none">
              <span className="text-lg leading-none text-gold">{s.name}</span>
              {s.worn ? (
                <span className={`text-base leading-none ${up ? "text-jade" : "text-muted"}`}>
                  {layerText(s.worn)}
                  {up ? " ▲" : ""}
                </span>
              ) : null}
            </span>
            {s.worn ? (
              <WornBody t={s.worn} wide={wide} spiritRoot={spiritRoot} />
            ) : (
              <span
                className={`flex w-full flex-1 gap-1 leading-tight ${wide ? "items-end justify-between" : "flex-col justify-between"}`}
              >
                <span className="text-base leading-tight text-muted">{s.note}</span>
                <span
                  className={`text-lg leading-none ${spare.length > 0 ? "text-jade" : "text-muted"}`}
                >
                  {spare.length > 0 ? `+ Chọn (${spare.length} quyển)` : "Chưa có quyển"}
                </span>
              </span>
            )}
          </button>
        );
      })}
      {slots.some((s) => s.worn && canAdvance(s.worn, have)) ? (
        <p className="col-span-2 m-0 text-base text-jade">▲ lên tầng hoặc đột phá được ngay</p>
      ) : null}
    </section>
  );
}

function WornBody({
  t,
  wide,
  spiritRoot,
}: {
  t: TechniqueView;
  wide: boolean;
  spiritRoot: readonly ElementId[];
}) {
  const effect = (
    <span
      className={`text-base leading-tight text-muted ${wide ? "line-clamp-2" : "line-clamp-3"}`}
    >
      {shortEffect(t, spiritRoot)}
    </span>
  );
  return (
    <>
      <span className="flex items-center gap-2">
        <BookFrame id={t.techniqueId} quality={t.quality} />
        <span className="flex min-w-0 flex-col gap-1">
          <span className="line-clamp-2 text-lg leading-none">{nameOf(t.techniqueId)}</span>
          {wide ? effect : null}
        </span>
      </span>
      {wide ? null : effect}
    </>
  );
}

/** Bấm vào một ô: xem quyển đang lắp, lên tầng, hoặc đổi sang quyển khác. */
function SlotSheet({
  slot,
  books,
  worn,
  spiritRoot,
  have,
  busy,
  note,
  onUse,
  actsFor,
  onQuality,
  onRemove,
}: {
  slot: Slot;
  books: readonly Book[];
  worn: readonly string[];
  spiritRoot: readonly ElementId[];
  have: Have;
  busy: boolean;
  note: React.ReactNode;
  onUse: (b: Book) => void;
  actsFor: (id: string) => TechniqueActs;
  onQuality: (b: Book) => void;
  onRemove: (id: string) => void;
}) {
  const now = slot.worn;
  const mine = books.find((b) => b.t.id === now?.techniqueId);
  // Chiêu phụ đang lắp vẫn đưa lên làm chiêu chính được.
  const others = books.filter(
    (b) =>
      b.t.kind === slot.kind &&
      b.t.id !== now?.techniqueId &&
      (slot.main || !worn.includes(b.t.id)),
  );
  return (
    <div className="flex flex-col gap-3 text-lg">
      <p className="m-0 -mt-2 text-muted">{slot.note}.</p>
      {now ? (
        <>
          <TechniqueInfo
            t={now}
            named
            spiritRoot={spiritRoot}
            have={have}
            busy={busy}
            acts={actsFor(now.techniqueId)}
          />
          {mine?.scroll ? (
            <Button disabled={busy} onClick={() => onQuality(mine)}>
              Nâng phẩm bằng bí tịch đang có
            </Button>
          ) : null}
        </>
      ) : null}
      {note}
      {others.length > 0 ? (
        <section aria-label="Chọn quyển" className="flex flex-col gap-2">
          <h3 className="m-0 text-xl text-gold">
            {now ? "Đổi sang quyển khác" : "Chọn một quyển"}
          </h3>
          {others.map((b) => (
            <BookRow
              key={b.t.id}
              book={b}
              spiritRoot={spiritRoot}
              tag={worn.includes(b.t.id) ? "đang là chiêu phụ" : undefined}
              action={
                <Button
                  variant="primary"
                  className="px-3 text-lg"
                  disabled={busy}
                  onClick={() => onUse(b)}
                >
                  {b.known ? (now ? "Đổi" : "Lắp") : now ? "Học, đổi" : "Học, lắp"}
                </Button>
              }
            />
          ))}
        </section>
      ) : (
        <p className="m-0 text-muted">
          {now ? "Chưa có quyển nào khác cho ô này." : "Chưa có quyển nào cho ô này."} Hạ boss chắc
          chắn rơi bí tịch, tinh anh thỉnh thoảng rơi.
        </p>
      )}
      {now ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => onRemove(now.techniqueId)}
          className="min-h-11 bg-transparent text-lg text-muted underline"
        >
          Bỏ ra, để ô trống
        </button>
      ) : null}
    </div>
  );
}

/** Nút trong bảng mở từ Kho: lắp vào ô nào thì nút nói rõ ô đó. */
function BookActions({
  book,
  slots,
  worn,
  busy,
  onUse,
  onLearn,
  onRemove,
}: {
  book: Book;
  slots: readonly Slot[];
  worn: readonly string[];
  busy: boolean;
  onUse: (s: Slot) => void;
  onLearn: () => void;
  onRemove: () => void;
}) {
  const mine = slots.filter((s) => s.kind === book.t.kind);
  // Ô trống lên trước; nhiều ô trống cùng tên thì một nút là đủ.
  const empty = mine.filter((s) => !s.worn);
  const targets = [
    ...empty.filter((s, i) => empty.findIndex((x) => x.name === s.name) === i),
    ...mine.filter((s) => s.worn && (s.main || empty.length === 0)),
  ];
  const at = mine.find((s) => s.worn?.techniqueId === book.t.id);
  const verb = book.known ? "Lắp" : "Học và lắp";
  return (
    <div className="flex flex-col gap-2">
      {book.known && book.scroll ? (
        <Button disabled={busy} onClick={onLearn}>
          Nâng phẩm bằng bí tịch đang có
        </Button>
      ) : null}
      {at ? (
        <>
          <p className="m-0 text-jade">Đang lắp ở ô {at.name}.</p>
          <Button disabled={busy} onClick={onRemove}>
            Bỏ ra
          </Button>
        </>
      ) : (
        targets.map((s) => (
          <Button
            key={s.id}
            variant={s.worn ? "secondary" : "primary"}
            disabled={busy}
            onClick={() => onUse(s)}
            className="leading-tight"
          >
            {s.worn ? `${verb}, thay ${nameOf(s.worn.techniqueId)}` : `${verb} vào ô ${s.name}`}
          </Button>
        ))
      )}
      {!book.known && !worn.includes(book.t.id) ? (
        <Button disabled={busy} onClick={onLearn}>
          Chỉ học, chưa lắp
        </Button>
      ) : null}
    </div>
  );
}

const CHIPS: readonly { id: TechniqueKind | ""; name: string }[] = [
  { id: "", name: "Tất cả" },
  ...(["cong-kich", "tam-phap", "than-phap", "ho-the", "bi-thuat"] as const).map((id) => ({
    id,
    name: kindLabel(id),
  })),
];

/** Mọi quyển trong một danh sách: mới nhặt, đã học, và chưa có thì rơi ở đâu. */
function Library({
  books,
  spare,
  worn,
  spiritRoot,
  busy,
  onLearn,
  onOpen,
}: {
  books: readonly Book[];
  spare: number;
  worn: readonly string[];
  spiritRoot: readonly ElementId[];
  busy: boolean;
  onLearn: (b: Book) => void;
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
        (id) => fits(techniqueDef(id)?.kind) && !books.some((b) => b.t.id === id),
      );
      return ids.length > 0 ? [{ z, ids }] : [];
    });
  return (
    <>
      <div role="group" aria-label="Lọc theo loại" className="grid grid-cols-3 gap-1">
        {CHIPS.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={kind === c.id}
            onClick={() => setKind(c.id)}
            className={`px-frame min-h-11 text-lg ${
              kind === c.id ? "bg-on text-gold [--px-c:var(--color-gold)]" : "bg-panel-2 text-muted"
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>
      {fresh.length > 0 ? (
        <section aria-label="Mới nhặt" className="flex flex-col gap-2">
          <h2 className="m-0 text-xl text-jade">Mới nhặt · {fresh.length}</h2>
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
      <section aria-label="Đã học" className="flex flex-col gap-2">
        <h2 className="m-0 text-xl text-gold">Đã học · {known.length}</h2>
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
          <h2 className="m-0 text-xl text-gold">Chưa có, rơi ở đâu</h2>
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
    </>
  );
}

/** Dải nhỏ cuối màn: vào trận đã có sẵn những gì, kể cả chiêu của tu sĩ và pháp bảo. */
function StartKit({ player, me }: { player: Player; me: CharacterRow }) {
  const { items } = useInventory();
  const character = GAME_DATA.characters.find((c) => c.id === me.id);
  if (!character) return null;
  const gear = (items ?? []).filter((i) => i.equippedBy === me.id);
  const stats = computeStats(statsInputOf(player, me.id, gear), GAME_DATA);
  const max = GAME_DATA.runRules.maxActiveSkills;
  const actives = startingSkills(character.startSkill, stats).slice(0, max);
  const passives = stats.secrets.flatMap((s) =>
    s.kind === "passive" ? [{ id: s.passive, level: s.level }] : [],
  );
  const nameOfSkill = (id: string) =>
    [...GAME_DATA.activeSkills, ...GAME_DATA.passiveSkills].find((s) => s.id === id)?.name ?? id;
  return (
    <section aria-label="Vào trận có sẵn" className="px-inset flex flex-col gap-2 p-2">
      <h2 className="m-0 text-lg text-gold">Vào trận có sẵn</h2>
      {[...actives, ...passives].map((s) => (
        <div key={s.id} className="flex items-center gap-2 text-lg leading-none">
          <SkillIcon skill={s.id} />
          {nameOfSkill(s.id)}
          <span className="text-muted">
            cấp {s.level}
            {s.id === character.startSkill ? " · chiêu của tu sĩ" : ""}
          </span>
        </div>
      ))}
      <p className="m-0 text-base text-muted">
        Còn {max - actives.length} chiêu nữa chọn dần khi lên cấp trong trận.
      </p>
    </section>
  );
}
