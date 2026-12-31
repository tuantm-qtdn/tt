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
import { backTo } from "../app/back.ts";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { Arrow, around } from "../components/ui/Arrow.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { Price, SubScreen } from "../components/ui/Kit.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { PagedGrid } from "../components/ui/PagedGrid.tsx";
import { PixelIcon } from "../components/ui/PixelIcon.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { hallStyle, STAGE, useSceneZoom } from "../components/ui/Screen.tsx";
import { AlchemyIcon, PetIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import { Badge } from "../components/ui/TabRow.tsx";
import { petTalentText } from "./pet-text.ts";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const vn = (n: number) => n.toLocaleString("vi-VN");
const qOf = (id: QualityId) => QUALITIES.find((q) => q.id === id);
const petOf = (id: string) => PETS.find((p) => p.id === id);
const frame = (q: QualityId) => ({ ["--px-c" as string]: qOf(q)?.color });

type Act = ReturnType<typeof useGame>["act"];
type Run = (work: (act: Act) => Promise<string>) => void;

type Panel = "cho-an" | "dung-hop" | "ap-trung";
const PANEL_TITLE: Record<Panel, string> = {
  "cho-an": "Cho",
  "dung-hop": "Dung hợp",
  "ap-trung": "Ấp trứng",
};

/** Màn Linh sủng: chọn con mang theo, xem chỉ số; ấp trứng, dung hợp, cho ăn mở bằng nút. */
export function LinhSungPage() {
  const { ref, zoom, big } = useSceneZoom<HTMLElement>(4);
  const player = usePlayer();
  const { act } = useGame();
  const [sel, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  if (!player) return null;

  const run: Run = (work) => {
    setBusy(true);
    setMsg(null);
    work(act)
      .then((text) => {
        setMsg(text);
      })
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };
  const id = sel ?? player.pets.find((p) => p.slot === 1)?.id ?? PETS[0]?.id;
  const def = PETS.find((p) => p.id === id);
  if (!def) return null;
  const view = player.pets.find((p) => p.id === id);
  const q = view ? qOf(view.quality) : undefined;
  const el = ELEMENTS.find((e) => e.id === def.element);
  const pick = (to: string) => {
    setSel(to);
    setMsg(null);
  };
  const open = (p: Panel) => {
    setPanel(p);
    setMsg(null);
  };
  const eggs = QUALITIES.reduce((n, x) => n + qtyOf(player, PET_EGG, x.id), 0);
  const fusable = view ? fuseRows(def, view, player).filter((r) => r.have >= r.need).length : 0;
  const ids = PETS.map((p) => p.id);

  return (
    <SubScreen
      split
      footer={
        <>
          <div className={`grid gap-2 ${view ? "grid-cols-4" : "grid-cols-1"}`}>
            {view ? (
              <>
                <Small badge={fusable} onClick={() => open("dung-hop")}>
                  Dung hợp
                </Small>
                <Small badge={eggs} onClick={() => open("ap-trung")}>
                  Ấp trứng
                </Small>
                <Equip def={def} view={view} busy={busy} run={run} />
              </>
            ) : (
              <Small badge={eggs} onClick={() => open("ap-trung")}>
                Ấp trứng
              </Small>
            )}
          </div>
          {view ? (
            <Button
              variant="gold"
              className="min-h-15 text-2xl!"
              sub="tốn thảo dược và linh thạch"
              onClick={() => open("cho-an")}
            >
              Cho ăn
            </Button>
          ) : (
            <Claim def={def} player={player} busy={busy} run={run} />
          )}
        </>
      }
    >
      <section
        ref={ref}
        aria-label={def.name}
        className={`px-frame relative flex min-h-[190px] flex-1 [@media(max-height:700px)]:min-h-[140px] items-center justify-between px-2 ${STAGE}`}
        style={{
          ...hallStyle(-240, big ? Math.ceil((zoom * 224) / 384) / 2 : 1),
          ["--px-c" as string]: q?.color,
        }}
      >
        <Arrow dir={-1} label="Linh sủng trước" onClick={() => pick(around(ids, def.id, -1))} />
        <div className="flex min-w-0 flex-col items-center gap-1.5 text-center leading-none">
          <h2 className="m-0 text-[30px] font-normal leading-none text-gold [text-shadow:2px_2px_0_#000]">
            {def.name}
          </h2>
          <span className="text-lg leading-none">
            <span style={{ color: el?.color }}>
              <SmallIcon icon={`he-${def.element}`} /> {el?.name}
            </span>
            {q ? <span style={{ color: q.color }}> · {q.name}</span> : null}
          </span>
          <span
            className={`[@media(max-height:700px)]:-my-7 [@media(max-height:700px)]:scale-[.6] pad:my-10! pad:scale-[1.75]! ${view ? "" : "brightness-[.35] grayscale"}`}
          >
            <PetIcon pet={def.id} zoom={4} />
          </span>
        </div>
        <Arrow dir={1} label="Linh sủng sau" onClick={() => pick(around(ids, def.id, 1))} />
        {view?.slot ? (
          <span className="absolute left-0 top-0 bg-jade px-1.5 text-lg leading-5 text-jade-ink">
            {view.slot === 1 ? "đang theo" : "con phụ"}
          </span>
        ) : null}
        {msg && !panel ? (
          <p
            role="status"
            className="absolute inset-x-0 bottom-0 m-0 bg-ink/85 px-2 py-1 text-center text-lg leading-tight text-gold"
          >
            {msg}
          </p>
        ) : null}
      </section>

      <div role="group" aria-label="Chọn linh sủng" className="grid shrink-0 grid-cols-5 gap-1.5">
        {PETS.map((p) => {
          const own = player.pets.find((x) => x.id === p.id);
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={p.id === id}
              aria-label={`${p.name}${own ? (own.slot === 1 ? ", đang theo" : own.slot === 2 ? ", con phụ" : "") : ", chưa có"}`}
              onClick={() => pick(p.id)}
              className={`px-btn relative grid h-[58px] min-w-0 place-items-center pb-1 ${p.id === id ? "bg-on" : "bg-panel"}`}
              style={own ? frame(own.quality) : undefined}
            >
              <span className={own ? "" : "brightness-[.35] grayscale"}>
                <PetIcon pet={p.id} />
              </span>
              {own?.slot ? (
                <span className="absolute bottom-0 right-0 bg-ink p-0.5 text-jade">
                  <PixelIcon name="check" size={12} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {view ? <Owned def={def} view={view} /> : <Missing def={def} player={player} />}

      <Modal
        open={panel !== null}
        title={
          panel
            ? `${PANEL_TITLE[panel]}${panel === "ap-trung" ? "" : ` ${def.name}`}${panel === "cho-an" ? " ăn" : ""}`
            : ""
        }
        onClose={() => setPanel(null)}
      >
        {panel ? (
          <div className="flex flex-col gap-2 text-lg">
            {panel === "ap-trung" ? (
              <Eggs player={player} busy={busy} run={run} />
            ) : !view ? null : panel === "dung-hop" ? (
              <Fusion def={def} view={view} player={player} busy={busy} run={run} />
            ) : (
              <Feeding def={def} view={view} player={player} busy={busy} run={run} />
            )}
            <p role="status" className="m-0 min-h-6 leading-tight text-gold">
              {msg}
            </p>
          </div>
        ) : null}
      </Modal>
    </SubScreen>
  );
}

const qtyOf = (player: Player, code: string, quality: QualityId) =>
  player.stacks.find((s) => s.code === code && s.quality === quality)?.qty ?? 0;

function Eggs({ player, busy, run }: { player: Player; busy: boolean; run: Run }) {
  const eggs = QUALITIES.map((q) => ({ q, n: qtyOf(player, PET_EGG, q.id) })).filter(
    (e) => e.n > 0,
  );
  const hatch = (quality: QualityId, times: number) =>
    run(async (act) => {
      const r = await act<HatchResult>("/pets/hatch", { quality, times });
      // Gộp con trùng tên để ấp 50 trứng vẫn chỉ vài dòng.
      const names = PETS.flatMap((p) => {
        const got = r.hatched.filter((h) => h.petId === p.id);
        if (got.length === 0) return [];
        return `${p.name}${got.length > 1 ? ` ×${got.length}` : ""}${got.some((h) => h.isNew) ? " (mới)" : ""}`;
      });
      return `Nở ra ${names.join(", ")}.`;
    });
  if (eggs.length === 0)
    return (
      <p className="m-0 flex items-center gap-3 text-muted">
        <PetIcon pet={PET_EGG} zoom={1.5} />
        Chưa có trứng linh thú. Trứng rơi từ tinh anh, boss và Rương linh thú ở Bảo Các.
      </p>
    );
  return (
    <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
      {eggs.map(({ q, n }) => (
        <li key={q.id} className="flex items-center gap-2">
          <PetIcon pet={PET_EGG} />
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
  );
}

const Info = ({ children }: { children: ReactNode }) => (
  <Card className="flex min-h-[104px] shrink-0 flex-col justify-center gap-1.5 p-2! text-lg leading-tight">
    {children}
  </Card>
);

function Missing({ def, player }: { def: Pet; player: Player }) {
  const u = petUnlock(def, player.records);
  return (
    <Info>
      <p className="m-0">
        <span className="text-muted">Cách có: </span>
        {def.unlock.kind === "egg" ? u.text : `${u.text}, hoặc nở từ trứng linh thú`}
      </p>
      <p className="m-0 text-gold">{petTalentText(def, "pham")}</p>
    </Info>
  );
}

function Claim(props: { def: Pet; player: Player; busy: boolean; run: Run }) {
  const { def, player, busy, run } = props;
  const u = petUnlock(def, player.records);
  const egg = def.unlock.kind === "egg";
  return (
    <Button
      variant="primary"
      className="min-h-15 shrink-0 text-2xl!"
      sub={egg || u.met ? undefined : u.text}
      disabled={busy || egg || !u.met}
      onClick={() =>
        run(async (act) => {
          await act(`/pets/${def.id}/claim`);
          return `Đã kết khế ước với ${def.name}.`;
        })
      }
    >
      {egg ? "Chỉ nở từ trứng" : u.met ? "Kết khế ước" : "Chưa đủ điều kiện"}
    </Button>
  );
}

function Owned({ def, view }: { def: Pet; view: PetView }) {
  const level = petLevel(view.exp, view.quality);
  const max = petMaxLevel(view.quality);
  const full = level >= max;
  const from = petExpAt(level);
  const to = petExpAt(level + 1);
  const bite = (lv: number) => `${Math.round(petBite(def, view.quality, lv) * 100)}%`;
  return (
    <Info>
      <p className="m-0 flex justify-between leading-none">
        <span>
          Cấp {level}/{max}
        </span>
        <span className="text-muted">
          {full
            ? nextQuality(view.quality)
              ? "Tăng phẩm để nuôi tiếp"
              : "Tối đa"
            : `${vn(view.exp - from)}/${vn(to - from)}`}
        </span>
      </p>
      <ProgressBar
        value={full ? 1 : (view.exp - from) / (to - from)}
        label={`Kinh nghiệm ${def.name}`}
      />
      <p className="m-0 flex justify-between whitespace-nowrap leading-none">
        <span>
          <span className="text-muted">Mỗi cú vồ</span> {bite(level)}
          {full ? null : <span className="text-jade"> → {bite(level + 1)}</span>} công
        </span>
        <span>
          <span className="text-muted">Nhịp</span> {vn(PET_RULES.cooldownSec)}s
        </span>
      </p>
      <p className="m-0 text-gold">{petTalentText(def, view.quality)}</p>
    </Info>
  );
}

/** Nút mang theo và nút làm con phụ. */
function Equip(props: { def: Pet; view: PetView; busy: boolean; run: Run }) {
  const { def, view, busy, run } = props;
  const equip = (slot: 1 | 2 | null) =>
    run(async (act) => {
      await act(`/pets/${def.id}/equip`, { slot });
      return slot === null
        ? `${def.name} ở lại động phủ.`
        : `${def.name} sẽ theo vào trận${slot === 2 ? " cùng Ngự thú sư" : ""}.`;
    });
  return (
    <>
      <Small disabled={busy} sub="Ngự thú sư" onClick={() => equip(view.slot === 2 ? null : 2)}>
        {view.slot === 2 ? "Bỏ phụ" : "Con phụ"}
      </Small>
      <Small
        jade={view.slot !== 1}
        disabled={busy}
        onClick={() => equip(view.slot === 1 ? null : 1)}
      >
        {view.slot === 1 ? "Để ở nhà" : "Mang theo"}
      </Small>
    </>
  );
}

/** Nút phụ ở hàng trên của dải đáy, kèm số việc đang chờ. */
const Small = ({
  children,
  sub,
  badge = 0,
  jade = false,
  disabled = false,
  onClick,
}: {
  children: ReactNode;
  sub?: string;
  badge?: number;
  jade?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) => (
  <Button
    variant={jade ? "primary" : "secondary"}
    className="relative min-h-13 whitespace-nowrap px-0.5! text-lg! leading-none"
    sub={sub}
    disabled={disabled}
    onClick={onClick}
  >
    {children}
    {badge > 0 ? <Badge>{badge}</Badge> : null}
  </Button>
);

/** Các lượt dung hợp có thể có: con đang nuôi cùng con trùng cùng phẩm, hoặc ghép con trùng phẩm thấp hơn. */
const fuseRows = (def: Pet, view: PetView, player: Player) =>
  QUALITIES.flatMap((q) => {
    const need = fuseNeed(view.quality, q.id);
    const have = qtyOf(player, spareCode(def.id), q.id);
    const to = nextQuality(q.id);
    // Phẩm thấp hơn con đang nuôi thì chỉ hiện khi có con trùng.
    return need !== null && to && (q.id === view.quality || have > 0)
      ? [{ q, need, have, to, main: q.id === view.quality }]
      : [];
  });

function Fusion(props: { def: Pet; view: PetView; player: Player; busy: boolean; run: Run }) {
  const { def, view, player, busy, run } = props;
  const rows = fuseRows(def, view, player);
  return (
    <>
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
              run(async (act) => {
                await act(`/pets/${def.id}/fuse`, { quality: q.id });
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
    </>
  );
}

/** Cho ăn: thảo dược và con trùng của mọi linh sủng. Bấm một ô để chọn món, rồi bấm nút dưới. */
function Feeding(props: { def: Pet; view: PetView; player: Player; busy: boolean; run: Run }) {
  const { def, view, player, busy, run } = props;
  const [picked, setPicked] = useState<string | null>(null);
  const stones = player.currencies["linh-thach"] ?? 0;
  const tier = (q: QualityId) => qOf(q)?.tier ?? 0;
  const key = (s: { code: string; quality: QualityId }) => `${s.code}|${s.quality}`;
  const foods = player.stacks
    .filter((s) => s.qty > 0 && foodExp(def, s.code, s.quality) > 0)
    .sort((a, b) => tier(a.quality) - tier(b.quality) || a.code.localeCompare(b.code));
  const level = petLevel(view.exp, view.quality);
  if (level >= petMaxLevel(view.quality)) return <p className="m-0">Đã đầy cấp của phẩm này.</p>;
  // Ăn hết món đang chọn thì sang món đầu danh sách.
  const food = foods.find((s) => key(s) === picked) ?? foods[0];
  if (!food) return <p className="m-0">Chưa có thức ăn. Thảo dược nhận sau mỗi trận.</p>;
  const each = foodExp(def, food.code, food.quality);
  // Mua hết trong khả năng linh thạch, dừng khi đầy cấp.
  const afford = Math.floor(stones / (each * PET_RULES.stonesPerExp));
  const all = feedPet(def, view, {
    ...food,
    qty: Math.min(999, food.qty, Math.max(0, afford)),
  }).used;
  const feed = (qty: number) =>
    run(async (act) => {
      const r = await act<FeedPetResult>(`/pets/${def.id}/feed`, {
        code: food.code,
        quality: food.quality,
        qty,
      });
      return `Đã ăn ${r.used} phần, hiện cấp ${r.level}, tốn ${vn(r.stones)} linh thạch.`;
    });
  return (
    <>
      <p className="m-0 text-base leading-tight text-muted">
        Thảo dược cùng hệ được thêm nửa kinh nghiệm. Mỗi điểm kinh nghiệm tốn{" "}
        {PET_RULES.stonesPerExp} linh thạch, đang có {vn(stones)}.
      </p>
      <div className="flex h-[min(34dvh,300px)] flex-col gap-2">
        <PagedGrid
          label="Thức ăn"
          list={foods}
          cols={5}
          row={56}
          extra={
            <span>
              Cấp {level}/{petMaxLevel(view.quality)}
            </span>
          }
          render={(s) => {
            const spare = PETS.find((p) => spareCode(p.id) === s.code);
            return (
              <button
                key={key(s)}
                type="button"
                aria-label={`${stackName(s.code)} ${qOf(s.quality)?.name}, có ${s.qty}`}
                aria-pressed={key(s) === key(food)}
                onClick={() => setPicked(key(s))}
                className={`px-frame relative grid min-w-0 place-items-center ${key(s) === key(food) ? "bg-on outline-2 outline-gold" : "bg-panel-2"}`}
                style={frame(s.quality)}
              >
                {spare ? (
                  <PetIcon pet={spare.id} />
                ) : HERBS.some((h) => h.id === s.code) ? (
                  <AlchemyIcon code={s.code} />
                ) : null}
                <span className="absolute bottom-0 right-1 text-base leading-none text-gold">
                  {s.qty}
                </span>
              </button>
            );
          }}
        />
      </div>
      <p className="m-0 flex justify-between leading-none">
        <span style={{ color: qOf(food.quality)?.color }}>
          {stackName(food.code)} {qOf(food.quality)?.name}
        </span>
        <span className="text-muted">+{vn(each)} mỗi phần</span>
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button
          disabled={busy || all < 1}
          sub={<Price cost={{ "linh-thach": each * PET_RULES.stonesPerExp }} />}
          onClick={() => feed(1)}
        >
          Cho ăn 1
        </Button>
        <Button
          variant="gold"
          disabled={busy || all < 2}
          sub={
            all > 1 ? <Price cost={{ "linh-thach": all * each * PET_RULES.stonesPerExp }} /> : null
          }
          onClick={() => feed(all)}
        >
          {all > 1 ? `Cho ăn ${all}` : afford < 1 ? "Thiếu linh thạch" : "Cho ăn hết"}
        </Button>
      </div>
    </>
  );
}

/** Linh sủng sẽ theo tu sĩ này vào trận; con phụ chỉ tính với Ngự thú sư. */
export const carriedPets = (pets: readonly PetView[], characterId: string): PetView[] => {
  const n = petSlots(characterId, GAME_DATA);
  return pets
    .filter((p) => p.slot !== null && p.slot <= n)
    .sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0));
};

/** Dòng linh sủng ở màn Vào trận: tu sĩ này sẽ mang con nào. */
export function PetRow({ pets, characterId }: { pets: readonly PetView[]; characterId: string }) {
  const carried = carriedPets(pets, characterId);
  return (
    <Link
      to="/them/linh-sung"
      state={backTo("/vao-tran")}
      aria-label={`Linh sủng: ${carried.map((p) => petOf(p.id)?.name).join(", ") || "không mang"}, bấm để đổi`}
      className="px-btn flex h-[54px] min-w-0 items-center justify-center gap-1 whitespace-nowrap bg-panel px-1 text-base leading-none text-text no-underline"
    >
      {carried.map((p) => (
        <PetIcon key={p.id} pet={p.id} />
      ))}
      {/* Mang hai con thì hai hình đã đủ rộng ô, bỏ chữ. */}
      {carried.length > 1 ? null : (
        <span>
          {carried.length === 0 ? "Không mang" : "Linh sủng"}
          <span className="mt-0.5 block text-gold">Đổi ⇄</span>
        </span>
      )}
    </Link>
  );
}
