import {
  ELEMENTS,
  type FeedPetResult,
  feedPet,
  foodExp,
  fuseNeed,
  GAME_DATA,
  type HatchResult,
  HERBS,
  nextQuality,
  type Pet,
  PET_EGG,
  PET_RULES,
  petBite,
  petExpAt,
  petLevel,
  petMaxLevel,
  PETS,
  petSlots,
  petUnlock,
  type PetView,
  QUALITIES,
  type QualityId,
  spareCode,
  stackName,
} from "@tt/shared";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { api } from "../api/client.ts";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { QualityBadge } from "../components/ui/QualityBadge.tsx";
import { AlchemyIcon, PetIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import { petTalentText } from "./pet-text.ts";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const vn = (n: number) => n.toLocaleString("vi-VN");
const qOf = (id: QualityId) => QUALITIES.find((q) => q.id === id);
const petOf = (id: string) => PETS.find((p) => p.id === id);
const frame = (q: QualityId) => ({ ["--px-c" as string]: qOf(q)?.color });

type Run = (work: () => Promise<string>) => void;

/** Màn Linh sủng: chọn con mang theo, xem chỉ số, ấp trứng, dung hợp con trùng, cho ăn. */
export function LinhSungPage() {
  const player = usePlayer();
  const { refresh } = useGame();
  const [sel, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!player) return null;

  const run: Run = (work) => {
    setBusy(true);
    setMsg(null);
    work()
      .then(async (text) => {
        await refresh();
        setMsg(text);
      })
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };
  const id = sel ?? player.pets.find((p) => p.slot === 1)?.id ?? PETS[0]?.id;
  const def = PETS.find((p) => p.id === id);
  const view = player.pets.find((p) => p.id === id);

  return (
    <div className="flex flex-col gap-3 p-3">
      <h1 className="m-0 text-2xl font-normal text-gold">
        <Link to="/" className="text-muted no-underline" aria-label="Quay lại Động phủ">
          ‹{" "}
        </Link>
        Linh sủng
      </h1>
      <Eggs player={player} busy={busy} run={run} />
      <div role="group" aria-label="Chọn linh sủng" className="grid grid-cols-3 gap-2">
        {PETS.map((p) => {
          const own = player.pets.find((x) => x.id === p.id);
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={p.id === id}
              aria-label={`${p.name}${own ? "" : ", chưa có"}`}
              onClick={() => {
                setSel(p.id);
                setMsg(null);
              }}
              className={`px-frame relative flex h-[92px] flex-col items-center justify-center gap-1 text-base leading-none ${
                p.id === id ? "bg-on" : "bg-panel"
              }`}
              style={own ? frame(own.quality) : undefined}
            >
              <span className={own ? "" : "brightness-[.35] grayscale"}>
                <PetIcon pet={p.id} zoom={1.5} />
              </span>
              {p.name}
              {own ? (
                <span className="absolute right-1 top-0.5 text-gold">
                  {petLevel(own.exp, own.quality)}
                </span>
              ) : null}
              {own?.slot ? (
                <span className="absolute left-0 top-0 bg-jade px-1 leading-[15px] text-jade-ink">
                  {own.slot === 1 ? "theo" : "phụ"}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <p role="status" className="m-0 min-h-6 text-lg text-gold">
        {msg}
      </p>
      {def && view ? (
        <Owned key={def.id} def={def} view={view} player={player} busy={busy} run={run} />
      ) : def ? (
        <Missing def={def} player={player} busy={busy} run={run} />
      ) : null}
    </div>
  );
}

const qtyOf = (player: Player, code: string, quality: QualityId) =>
  player.stacks.find((s) => s.code === code && s.quality === quality)?.qty ?? 0;

function Eggs({ player, busy, run }: { player: Player; busy: boolean; run: Run }) {
  const eggs = QUALITIES.map((q) => ({ q, n: qtyOf(player, PET_EGG, q.id) })).filter(
    (e) => e.n > 0,
  );
  const hatch = (quality: QualityId, times: number) =>
    run(async () => {
      const r = await api<HatchResult>("POST", "/pets/hatch", { quality, times });
      const names = r.hatched.map((h) => `${petOf(h.petId)?.name ?? ""}${h.isNew ? " (mới)" : ""}`);
      return `Nở ra ${names.join(", ")}.`;
    });
  return (
    <Card className="flex items-center gap-3 text-lg">
      <PetIcon pet={PET_EGG} zoom={1.5} />
      {eggs.length === 0 ? (
        <p className="m-0 text-muted">Chưa có trứng linh thú. Trứng rơi từ tinh anh và boss.</p>
      ) : (
        <ul className="m-0 flex flex-1 list-none flex-col gap-1.5 p-0">
          {eggs.map(({ q, n }) => (
            <li key={q.id} className="flex items-center gap-2">
              <span className="flex-1" style={{ color: q.color }}>
                {q.name} ×{n}
              </span>
              <Button disabled={busy} onClick={() => hatch(q.id, 1)}>
                Ấp
              </Button>
              {n > 1 ? (
                <Button disabled={busy} onClick={() => hatch(q.id, Math.min(50, n))}>
                  Ấp {Math.min(50, n)}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Missing(props: { def: Pet; player: Player; busy: boolean; run: Run }) {
  const { def, player, busy, run } = props;
  const u = petUnlock(def, player.records);
  return (
    <Card className="flex flex-col gap-2 text-lg">
      <h2 className="m-0 text-2xl font-normal text-gold">{def.name}</h2>
      <p className="m-0 text-muted">{def.desc}</p>
      <p className="m-0">{petTalentText(def, "pham")}</p>
      <p className="m-0">
        <span className="text-muted">Cách có: </span>
        {def.unlock.kind === "egg" ? u.text : `${u.text}, hoặc nở từ trứng linh thú`}
      </p>
      {def.unlock.kind === "egg" ? null : (
        <Button
          variant="primary"
          disabled={busy || !u.met}
          onClick={() =>
            run(async () => {
              await api("POST", `/pets/${def.id}/claim`);
              return `Đã kết khế ước với ${def.name}.`;
            })
          }
        >
          {u.met ? "Kết khế ước" : "Chưa đủ điều kiện"}
        </Button>
      )}
    </Card>
  );
}

function Owned(props: { def: Pet; view: PetView; player: Player; busy: boolean; run: Run }) {
  const { def, view, player, busy, run } = props;
  const level = petLevel(view.exp, view.quality);
  const max = petMaxLevel(view.quality);
  const el = ELEMENTS.find((e) => e.id === def.element);
  const full = level >= max;
  const from = petExpAt(level);
  const to = petExpAt(level + 1);
  const equip = (slot: 1 | 2 | null) =>
    run(async () => {
      await api("POST", `/pets/${def.id}/equip`, { slot });
      return slot === null
        ? `${def.name} ở lại động phủ.`
        : `${def.name} sẽ theo vào trận${slot === 2 ? " cùng Ngự thú sư" : ""}.`;
    });
  const bite = (q: QualityId, lv: number) => `${Math.round(petBite(def, q, lv) * 100)}% công`;
  const up = nextQuality(view.quality);
  return (
    <>
      <Card className="flex flex-col gap-2 text-lg">
        <div className="flex items-center gap-3">
          <PetIcon pet={def.id} zoom={2} />
          <div className="min-w-0 flex-1">
            <h2 className="m-0 text-2xl font-normal leading-none text-gold">{def.name}</h2>
            <p className="m-0 mt-1" style={{ color: el?.color }}>
              <SmallIcon icon={`he-${def.element}`} /> {el?.name}
            </p>
          </div>
          <QualityBadge quality={view.quality} />
        </div>
        <p className="m-0 text-muted">{def.desc}</p>
        <ProgressBar
          value={full ? 1 : (view.exp - from) / (to - from)}
          label={`Kinh nghiệm ${def.name}`}
        />
        <p className="m-0 flex justify-between">
          <span>
            Cấp {level}/{max}
          </span>
          <span className="text-muted">
            {full
              ? up
                ? "Tăng phẩm để nuôi tiếp"
                : "Tối đa"
              : `${vn(view.exp - from)}/${vn(to - from)}`}
          </span>
        </p>
        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3">
          <dt className="text-muted">Mỗi cú vồ</dt>
          <dd className="m-0 text-right">
            {bite(view.quality, level)}
            {full ? null : <span className="text-jade"> → {bite(view.quality, level + 1)}</span>}
          </dd>
          <dt className="text-muted">Nhịp vồ</dt>
          <dd className="m-0 text-right">{vn(PET_RULES.cooldownSec)} giây</dd>
        </dl>
        <p className="m-0 text-gold">{petTalentText(def, view.quality)}</p>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant={view.slot === 1 ? "secondary" : "primary"}
            disabled={busy}
            onClick={() => equip(view.slot === 1 ? null : 1)}
          >
            {view.slot === 1 ? "Để ở nhà" : "Mang theo"}
          </Button>
          <Button disabled={busy} onClick={() => equip(view.slot === 2 ? null : 2)}>
            {view.slot === 2 ? "Bỏ con phụ" : "Làm con phụ"}
          </Button>
        </div>
        <p className="m-0 text-base text-muted">Con phụ chỉ vào trận khi đi cùng Ngự thú sư.</p>
      </Card>
      <Fusion def={def} view={view} player={player} busy={busy} run={run} />
      <Feeding def={def} view={view} player={player} busy={busy} run={run} />
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="flex flex-col gap-2 text-lg">
      <h2 className="m-0 text-xl font-normal text-gold">{title}</h2>
      {children}
    </Card>
  );
}

/** Dung hợp: con đang nuôi cùng hai con trùng cùng phẩm, hoặc ba con trùng phẩm thấp hơn. */
function Fusion(props: { def: Pet; view: PetView; player: Player; busy: boolean; run: Run }) {
  const { def, view, player, busy, run } = props;
  const rows = QUALITIES.flatMap((q) => {
    const need = fuseNeed(view.quality, q.id);
    const have = qtyOf(player, spareCode(def.id), q.id);
    const to = nextQuality(q.id);
    // Phẩm thấp hơn con đang nuôi thì chỉ hiện khi có con trùng.
    return need !== null && to && (q.id === view.quality || have > 0)
      ? [{ q, need, have, to, main: q.id === view.quality }]
      : [];
  });
  return (
    <Section title="Dung hợp con trùng">
      {rows.length === 0 ? <p className="m-0 text-muted">Đã đạt phẩm cao nhất.</p> : null}
      {rows.map(({ q, need, have, to, main }) => (
        <div key={q.id} className="flex items-center gap-2">
          <span className="flex-1 leading-tight">
            <span style={{ color: q.color }}>{q.name}</span> →{" "}
            <span style={{ color: qOf(to)?.color }}>{qOf(to)?.name}</span>
            <span className="block text-base text-muted">
              {main ? "Con đang nuôi và " : "Ghép "}
              {need} con trùng (có {have})
            </span>
          </span>
          <Button
            variant={main ? "primary" : "secondary"}
            disabled={busy || have < need}
            onClick={() =>
              run(async () => {
                await api("POST", `/pets/${def.id}/fuse`, { quality: q.id });
                return main
                  ? `${def.name} lên ${qOf(to)?.name}!`
                  : `Ghép được một con trùng ${qOf(to)?.name}.`;
              })
            }
          >
            Dung hợp
          </Button>
        </div>
      ))}
    </Section>
  );
}

/** Cho ăn: thảo dược và con trùng của mọi linh sủng. */
function Feeding(props: { def: Pet; view: PetView; player: Player; busy: boolean; run: Run }) {
  const { def, view, player, busy, run } = props;
  const stones = player.currencies["linh-thach"] ?? 0;
  const tier = (q: QualityId) => qOf(q)?.tier ?? 0;
  const foods = player.stacks
    .filter((s) => s.qty > 0 && foodExp(def, s.code, s.quality) > 0)
    .sort((a, b) => tier(a.quality) - tier(b.quality) || a.code.localeCompare(b.code));
  const full = petLevel(view.exp, view.quality) >= petMaxLevel(view.quality);
  const feed = (code: string, quality: QualityId, qty: number) =>
    run(async () => {
      const r = await api<FeedPetResult>("POST", `/pets/${def.id}/feed`, { code, quality, qty });
      return `Đã ăn ${r.used} phần, hiện cấp ${r.level}, tốn ${vn(r.stones)} linh thạch.`;
    });
  return (
    <Section title="Cho ăn để lên cấp">
      <p className="m-0 text-base text-muted">
        Thảo dược cùng hệ được thêm nửa kinh nghiệm. Mỗi điểm kinh nghiệm tốn{" "}
        {PET_RULES.stonesPerExp} linh thạch, đang có {vn(stones)}.
      </p>
      {full ? (
        <p className="m-0">Đã đầy cấp của phẩm này.</p>
      ) : foods.length === 0 ? (
        <p className="m-0">Chưa có thức ăn.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {foods.map((s) => {
            const each = foodExp(def, s.code, s.quality);
            // Mua hết trong khả năng linh thạch, dừng khi đầy cấp.
            const afford = Math.floor(stones / (each * PET_RULES.stonesPerExp));
            const all = feedPet(def, view, {
              ...s,
              qty: Math.min(999, s.qty, Math.max(0, afford)),
            }).used;
            const spare = PETS.find((p) => spareCode(p.id) === s.code);
            return (
              <li key={`${s.code}|${s.quality}`} className="flex items-center gap-2">
                {spare ? (
                  <PetIcon pet={spare.id} />
                ) : HERBS.some((h) => h.id === s.code) ? (
                  <AlchemyIcon code={s.code} />
                ) : null}
                <span className="min-w-0 flex-1 leading-tight">
                  <span style={{ color: qOf(s.quality)?.color }}>
                    {stackName(s.code)} ×{s.qty}
                  </span>
                  <span className="block text-base text-muted">+{vn(each)} mỗi phần</span>
                </span>
                <Button disabled={busy || all < 1} onClick={() => feed(s.code, s.quality, 1)}>
                  1
                </Button>
                <Button disabled={busy || all < 2} onClick={() => feed(s.code, s.quality, all)}>
                  {all > 1 ? all : "Hết"}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

/** Dòng linh sủng ở màn Vào trận: tu sĩ này sẽ mang con nào. */
export function PetRow({ pets, characterId }: { pets: readonly PetView[]; characterId: string }) {
  const n = petSlots(characterId, GAME_DATA);
  const carried = pets
    .filter((p) => p.slot !== null && p.slot <= n)
    .sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0));
  return (
    <Link
      to="/them/linh-sung"
      className="px-frame flex min-h-11 items-center gap-2 bg-panel px-2 text-lg text-text no-underline"
    >
      <span className="text-muted">Linh sủng</span>
      <span className="flex flex-1 flex-wrap items-center gap-x-2">
        {carried.length === 0
          ? "Không mang"
          : carried.map((p) => (
              <span key={p.id} className="flex items-center gap-1">
                <PetIcon pet={p.id} />
                <span style={{ color: qOf(p.quality)?.color }}>{petOf(p.id)?.name}</span>
              </span>
            ))}
      </span>
      <span className="text-muted">Đổi ›</span>
    </Link>
  );
}
