import {
  auraById,
  type AuraNeed,
  AURAS,
  type AuraContext,
  auraStep,
  type CharacterRow,
  characterRow,
  difficultyOf,
  GAME_DATA,
  highestRealm,
  LEGENDARY_LEVEL,
  legendaryStep,
  lookOf,
  majorNameAt,
  type Outfit,
  outfitOf,
  phantomById,
  phantomStep,
  ROBE_LEVEL,
  robeStep,
  type UnlockStep,
  type WearRequest,
} from "@tt/shared";
import { type ReactNode, useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { selectCharacter } from "../app/selected-character.ts";
import { assetUrl } from "../asset.ts";
import { Arrow, around } from "../components/ui/Arrow.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Fx } from "../components/ui/Fx.tsx";
import { PixelIcon } from "../components/ui/PixelIcon.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { homeStyle, Screen } from "../components/ui/Screen.tsx";
import { CharacterIcon, OutfitIcon } from "../components/ui/SheetIcon.tsx";
import { WornCharacter } from "../components/ui/WornCharacter.tsx";
import { dollAnim, dollFrames } from "../game/doll-anim.ts";
import { PHANTOM, phantomTexture } from "../game/outfit-art.ts";
import { procText } from "./proc-text.ts";

const RED = "#ff6b57";
const vn = (n: number) => n.toLocaleString("vi-VN");

type Tab = "robe" | "weapon" | "phantom" | "aura";
/** Món đang xem thử ở từng ô; null là tháo ra, bỏ trống là theo đồ đang mặc. */
type Trying = Partial<Record<Tab, string | null>>;

/** Cỡ và chỗ đặt hào quang quanh tu sĩ phóng 3 lần, tính từ chân. */
const AURA_AT: Readonly<Record<string, { zoom: number; bottom: number }>> = {
  "phap-tran": { zoom: 1.5, bottom: -20 },
  "u-minh": { zoom: 2, bottom: 0 },
  "tuyet-vu": { zoom: 1.5, bottom: 0 },
  "loi-quang": { zoom: 2, bottom: 2 },
  "linh-diep": { zoom: 1.5, bottom: 25 },
};

function auraNeedText(n: AuraNeed): string {
  switch (n.kind) {
    case "daoTam":
      return `Hoàn thành ${n.count} thử thách Đạo tâm, tính chung mọi tu sĩ`;
    case "tower":
      return `Leo Tháp Cửu Trọng tới tầng ${n.floor}`;
    case "zone": {
      const zone = GAME_DATA.zones.find((z) => z.id === n.zoneId)?.name ?? "";
      return `Phá đảo ${zone} ở ${difficultyOf(n.from)?.name ?? ""} trở lên`;
    }
    case "buy":
      return `Đổi bằng ${vn(n.spiritStones)} linh thạch`;
  }
}

const auraContext = (player: Player): AuraContext => ({
  realmLevel: highestRealm(player),
  daoTam: player.characters.reduce((s, c) => s + c.daoTam.length, 0),
  towerFloor: player.records.towerFloor,
  zones: player.zones,
  spiritStones: player.currencies["linh-thach"] ?? 0,
});

/** Số món nhận được ngay ở màn này của một tu sĩ. Hào quang mua bằng linh thạch không nhắc. */
export function outfitsReady(player: Player, row: CharacterRow): number {
  const set = outfitOf(row.id);
  if (!set || !row.unlocked) return 0;
  const { owned } = row.wardrobe;
  const ctx = auraContext(player);
  return (
    Number(!owned.includes(set.robe.id) && robeStep(row.realmLevel, row.daoTam.length).ready) +
    Number(
      !owned.includes(set.weapon.id) &&
        legendaryStep(row.realmLevel, row.wardrobe, set.weapon.id).ready,
    ) +
    set.phantoms.filter((p) => !owned.includes(p.id) && phantomStep(set, row.wardrobe, p.id).ready)
      .length +
    AURAS.filter(
      (a) => a.need.kind !== "buy" && !player.auras.includes(a.id) && auraStep(a, ctx).ready,
    ).length
  );
}

/** Màn Ngoại trang: xem thử, nhận và mặc pháp y, vũ khí truyền thuyết, hào quang. */
export function NgoaiTrangPage() {
  const { id = "" } = useParams();
  const player = usePlayer();
  const navigate = useNavigate();
  if (!player) return null;
  const row = characterRow(player, id);
  const set = outfitOf(id);
  if (!row.unlocked || !set) return <Navigate to="/tu-si" replace />;
  const ids = GAME_DATA.characters
    .map((c) => c.id)
    .filter((x) => player.characters.some((c) => c.id === x && c.unlocked));
  const turn = (step: number) => {
    const to = around(ids, id, step);
    selectCharacter(to);
    void navigate(`/tu-si/${to}/ngoai-trang`, { replace: true });
  };
  return <TuDo key={id} player={player} row={row} set={set} ids={ids} turn={turn} />;
}

interface Info {
  name: string;
  lines: readonly string[];
  /** Null khi món này không cần nhận (áo gốc, tháo ra) hoặc đã có. */
  step: UnlockStep | null;
  /** Vì sao chưa mở, và việc phải làm để nhận. */
  opens?: string;
  need?: string;
}

function TuDo({
  player,
  row,
  set,
  ids,
  turn,
}: {
  player: Player;
  row: CharacterRow;
  set: Outfit;
  ids: readonly string[];
  turn: (step: number) => void;
}) {
  const { act } = useGame();
  const id = row.id;
  const name = GAME_DATA.characters.find((c) => c.id === id)?.name ?? "";
  const worn = row.wardrobe;
  const [tab, setTab] = useState<Tab>("robe");
  const [trying, setTrying] = useState<Trying>({});
  const [hit, setHit] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Xem thử pháp tướng thì mặc thử luôn cả bộ, vì chỉ đủ bộ mới hiện.
  const full = trying.phantom ? { robe: set.robe.id, weapon: set.weapon.id } : {};
  const shown = { ...worn, ...full, ...trying };
  // Bấm xem vũ khí thì luôn cho thấy hình, kể cả khi đang ẩn.
  const look = lookOf(id, { ...shown, hideWeapon: worn.hideWeapon && !trying.weapon });
  const parts = Number(look.robe) + Number(shown.weapon !== null);
  const at = shown[tab];
  const isTrying = (["robe", "weapon", "phantom", "aura"] as const).some(
    (t) => shown[t] !== worn[t],
  );

  const send = (call: Promise<unknown>, after?: () => void) => {
    setBusy(true);
    setError(null);
    call
      .then(() => after?.())
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setBusy(false));
  };
  const drop = (t: Tab) =>
    setTrying((old) => Object.fromEntries(Object.entries(old).filter(([k]) => k !== t)));
  const wear = (req: WearRequest) => send(act(`/characters/${id}/wardrobe`, req), () => drop(tab));
  const claim = () => {
    if (!at) return;
    // Nhận hào quang xong thì bật luôn cho tu sĩ này; món khác thì server tự mặc.
    const done =
      tab === "aura"
        ? act(`/auras/${at}/claim`).then(() => act(`/characters/${id}/wardrobe`, { aura: at }))
        : act(`/characters/${id}/wardrobe/claim`, { itemId: at });
    send(done, () => {
      drop(tab);
      setHit((n) => n + 1);
    });
  };

  const owned = at === null || (tab === "aura" ? player.auras : worn.owned).includes(at);
  const info = describe(tab, at, { player, row, set, owned });
  const cells: { id: string | null; name: string; face: ReactNode }[] =
    tab === "robe"
      ? [
          { id: null, name: "Áo gốc", face: <CharacterIcon character={id} zoom={1.5} /> },
          {
            id: set.robe.id,
            name: set.name,
            face: <OutfitIcon item={set.robe.id} zoom={1.5} />,
          },
        ]
      : tab === "weapon"
        ? [
            { id: null, name: "Không đeo", face: <PixelIcon name="close" /> },
            {
              id: set.weapon.id,
              name: set.weapon.short,
              face: <OutfitIcon item={set.weapon.id} zoom={1.5} />,
            },
          ]
        : tab === "phantom"
          ? [
              { id: null, name: "Tắt", face: <PixelIcon name="close" /> },
              ...set.phantoms.map((p) => ({
                id: p.id,
                name: p.name,
                face: (
                  <img
                    src={assetUrl(`sprites/${phantomTexture(p.id)}.png`)}
                    alt=""
                    className="h-full min-h-0 [image-rendering:pixelated]"
                  />
                ),
              })),
            ]
          : [
              { id: null, name: "Tắt", face: <PixelIcon name="close" /> },
              ...AURAS.map((a) => ({
                id: a.id,
                name: a.name,
                face: (
                  <span className="absolute inset-0 overflow-hidden">
                    <Fx
                      name={a.fx}
                      loop
                      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
                    />
                  </span>
                ),
              })),
            ];
  const has = (x: string | null) =>
    x === null || (tab === "aura" ? player.auras : worn.owned).includes(x);
  const aura = look.aura ? auraById(look.aura) : undefined;
  const auraAt = aura && AURA_AT[aura.id];
  const auraFx =
    aura && auraAt ? (
      <Fx
        key={aura.id}
        name={aura.fx}
        loop
        zoom={auraAt.zoom}
        className="absolute left-1/2 -translate-x-1/2"
        style={{ bottom: auraAt.bottom / auraAt.zoom }}
      />
    ) : null;

  return (
    <Screen>
      <section
        aria-label={`${name} đang mặc`}
        className="px-frame relative min-h-[190px] flex-1 [@media(max-height:700px)]:min-h-[164px] overflow-hidden"
        style={homeStyle(id, 4, "0a0d1470")}
      >
        <div className="absolute inset-x-0 bottom-[56px]">
          {look.phantom ? (
            <span
              key={`t${hit}`}
              aria-hidden
              className={`phap-tuong ${hit ? "bung" : ""} absolute left-1/2 block`}
              style={{
                width: PHANTOM.w * 2,
                height: PHANTOM.h * 2,
                marginLeft: -PHANTOM.w,
                bottom: 16,
                backgroundImage: `url(${assetUrl(`sprites/${phantomTexture(look.phantom)}.png`)})`,
                backgroundSize: "100% 100%",
                imageRendering: "pixelated",
              }}
            />
          ) : null}
          {aura?.behind ? auraFx : null}
          <span className="relative mx-auto block w-24">
            <Doll id={id} look={look} hit={hit} />
          </span>
          {aura && !aura.behind ? auraFx : null}
          {hit && look.weapon ? (
            <Fx
              key={`f${hit}`}
              name={set.weapon.proc.fx}
              zoom={1.5}
              className="absolute left-1/2 -translate-x-1/2"
              style={{ bottom: -8 }}
            />
          ) : null}
        </div>
        <p className="m-0 absolute left-2.5 top-2 flex flex-col text-[26px] leading-none text-gold [text-shadow:2px_2px_0_#000,-1px_0_0_#000,0_-1px_0_#000]">
          {name}
          <span className="text-lg text-muted">
            {ids.indexOf(id) + 1}/{ids.length}
          </span>
        </p>
        {isTrying ? (
          <span className="absolute right-0 top-0 whitespace-nowrap bg-jade px-2 text-lg leading-6 text-jade-ink">
            Đang xem thử
          </span>
        ) : null}
        {ids.length > 1 ? (
          <>
            <span className="absolute left-1.5 top-1/2 -mt-6">
              <Arrow dir={-1} label="Tu sĩ trước" onClick={() => turn(-1)} />
            </span>
            <span className="absolute right-1.5 top-1/2 -mt-6">
              <Arrow dir={1} label="Tu sĩ sau" onClick={() => turn(1)} />
            </span>
          </>
        ) : null}
        <div className="absolute inset-x-0 bottom-0 flex h-[42px] items-center justify-between gap-1 bg-ink/85 pl-3 pr-1 text-lg leading-none">
          <span className="flex min-w-0 items-center gap-1.5 whitespace-nowrap">
            <span>
              {set.name} <span className={parts === 2 ? "text-jade" : "text-muted"}>{parts}/2</span>
            </span>
            {!look.phantom ? (
              <span className="text-muted [@media(max-width:389px)]:hidden">
                chưa bật pháp tướng
              </span>
            ) : (
              <span className="text-gold">{phantomById(look.phantom)?.name}</span>
            )}
          </span>
          <button
            type="button"
            onClick={() => setHit(hit + 1)}
            className="px-btn h-[34px] shrink-0 whitespace-nowrap bg-panel px-2.5 pb-1 text-lg leading-none"
          >
            Thử chiêu
          </button>
        </div>
      </section>

      <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.1fr)_minmax(0,1.05fr)] gap-1.5">
        <Slot
          on={tab === "robe"}
          name="Pháp y"
          value={worn.robe ? set.name : "Áo gốc"}
          onClick={() => setTab("robe")}
        />
        <Slot
          on={tab === "weapon"}
          legend
          name="Truyền thuyết"
          value={worn.weapon ? set.weapon.short : "Trống"}
          onClick={() => setTab("weapon")}
        />
        <Slot
          on={tab === "phantom"}
          name="Pháp tướng"
          value={(worn.phantom && phantomById(worn.phantom)?.name) || "Tắt"}
          onClick={() => setTab("phantom")}
        />
        <Slot
          on={tab === "aura"}
          name="Hào quang"
          value={(worn.aura && auraById(worn.aura)?.name) || "Tắt"}
          onClick={() => setTab("aura")}
        />
      </div>

      <div
        role="group"
        aria-label="Các món"
        className="grid shrink-0 gap-1.5"
        style={{ gridTemplateColumns: `repeat(${tab === "aura" ? 6 : 4}, minmax(0,1fr))` }}
      >
        {cells.map((x) => {
          const on = x.id === at;
          return (
            <button
              key={x.id ?? "khong"}
              type="button"
              aria-pressed={on}
              aria-label={has(x.id) ? x.name : `${x.name}, chưa có`}
              onClick={() => setTrying((old) => ({ ...old, [tab]: x.id }))}
              className={`px-frame relative flex h-[74px] flex-col [@media(max-height:700px)]:h-[62px] items-center whitespace-nowrap ${on ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel-2"}`}
            >
              <span
                className={`relative grid min-h-0 w-full flex-1 place-items-center ${has(x.id) ? "" : "brightness-50"}`}
              >
                {x.face}
              </span>
              <span
                className={`text-base leading-[20px] ${tab === "aura" ? "tracking-[-1px]" : ""} ${on ? "text-gold" : "text-muted"}`}
              >
                {x.name}
              </span>
              {x.id === worn[tab] ? (
                <span className="absolute right-0 top-0 bg-jade px-1 text-base leading-[18px] text-jade-ink">
                  ✓
                </span>
              ) : !has(x.id) ? (
                <span className="absolute right-1 top-1 text-text">
                  <PixelIcon name="lock" size={16} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <section
        aria-live="polite"
        className="px-frame flex h-[176px] shrink-0 flex-col justify-between bg-panel p-2.5 text-lg leading-tight"
      >
        <div>
          <h2
            className="m-0 text-2xl font-normal leading-none"
            style={{ color: tab === "weapon" && at ? RED : "var(--color-gold)" }}
          >
            {info.name}
          </h2>
          {error ? (
            <p role="alert" className="m-0 mt-1 text-[#f87171]">
              {error}
            </p>
          ) : (
            info.lines.map((l, i) => (
              <p key={l} className={`m-0 ${i === 0 ? "mt-1" : "text-muted"}`}>
                {l}
              </p>
            ))
          )}
        </div>
        {info.step ? (
          <Claim tab={tab} info={info} step={info.step} busy={busy} onClaim={claim} />
        ) : (
          <div className="flex gap-2">
            {tab === "weapon" && at && worn.weapon === at ? (
              <Button
                className="flex-1 whitespace-nowrap px-1!"
                disabled={busy}
                onClick={() => wear({ hideWeapon: !worn.hideWeapon })}
              >
                {worn.hideWeapon ? "Hiện hình" : "Ẩn hình"}
              </Button>
            ) : null}
            {at === worn[tab] ? (
              <Button disabled className="flex-1">
                {at === null && tab !== "robe" ? "Đang để trống" : "Đang mặc"}
              </Button>
            ) : (
              <Button
                variant="primary"
                className="flex-1"
                disabled={busy}
                onClick={() => wear({ [tab]: at })}
              >
                {at === null && tab !== "robe" ? "Tháo ra" : "Mặc"}
              </Button>
            )}
          </div>
        )}
      </section>
    </Screen>
  );
}

/** Tên, mô tả và điều kiện của món đang xem. Món chưa có thì bớt một dòng, chừa chỗ cho điều kiện. */
function describe(
  tab: Tab,
  at: string | null,
  { player, row, set, owned }: { player: Player; row: CharacterRow; set: Outfit; owned: boolean },
): Info {
  if (tab === "robe") {
    if (!at) return { name: "Áo gốc", lines: ["Áo lúc nhập môn, có sẵn."], step: null };
    const step = robeStep(row.realmLevel, row.daoTam.length);
    return {
      name: set.robe.name,
      lines: owned ? [set.robe.desc, "Chỉ đổi hình, không cộng chỉ số."] : [set.robe.desc],
      step: owned ? null : step,
      opens: `Mở khi đạt ${majorNameAt(ROBE_LEVEL)}`,
      need: `Xong ${step.need} thử thách Đạo tâm`,
    };
  }
  if (tab === "weapon") {
    if (!at)
      return {
        name: "Không đeo",
        lines: ["Ô riêng, không thay vũ khí ở Hành trang."],
        step: null,
      };
    return {
      name: set.weapon.name,
      lines: owned
        ? [`${procText(set.weapon.proc)}.`, set.weapon.look]
        : [`${procText(set.weapon.proc)}.`],
      step: owned ? null : legendaryStep(row.realmLevel, row.wardrobe, set.weapon.id),
      opens: `Mở khi đạt ${majorNameAt(LEGENDARY_LEVEL)}`,
      need: "Mảnh từ boss Tâm ma trở lên",
    };
  }
  if (tab === "phantom") {
    const p = at ? phantomById(at) : undefined;
    if (!p)
      return { name: "Tắt pháp tướng", lines: ["Bấm một pháp tướng để xem thử."], step: null };
    const step = phantomStep(set, row.wardrobe, p.id);
    return {
      name: p.name,
      lines: ["Hiện sau lưng khi mặc đủ bộ."],
      step: owned ? null : step,
      opens: "Mở khi có đủ hai món",
      need: `Mặc đủ bộ, hạ boss ${difficultyOf(p.from)?.name ?? ""} trở lên`,
    };
  }
  const aura = at ? auraById(at) : undefined;
  if (!aura) return { name: "Tắt hào quang", lines: ["Bấm một hào quang để xem thử."], step: null };
  return {
    name: aura.name,
    lines: ["Tu sĩ nào cũng dùng được, không cộng chỉ số."],
    step: owned ? null : auraStep(aura, auraContext(player)),
    opens: `Mở khi có tu sĩ đạt ${majorNameAt(ROBE_LEVEL)}`,
    need: auraNeedText(aura.need),
  };
}

/** Món chưa có: chưa mở thì nói cảnh giới cần đạt, mở rồi thì hiện tiến độ điều kiện. */
function Claim({
  tab,
  info,
  step,
  busy,
  onClaim,
}: {
  tab: Tab;
  info: Info;
  step: UnlockStep;
  busy: boolean;
  onClaim: () => void;
}) {
  return (
    <div className="flex items-end gap-2">
      <span className="flex min-w-0 flex-1 flex-col gap-1 leading-none">
        {step.open ? null : (
          <span className="flex items-center gap-1.5 text-gold">
            <PixelIcon name="lock" size={16} /> {info.opens}
          </span>
        )}
        <span className="flex justify-between gap-2 text-muted">
          <span>{info.need}</span>
          <span className={step.ready ? "text-jade" : ""}>
            {vn(step.have)}/{vn(step.need)}
          </span>
        </span>
        <ProgressBar value={step.have / step.need} label="Tiến độ" />
      </span>
      <Button variant="gold" disabled={busy || !step.ready} onClick={onClaim}>
        {tab === "weapon" ? "Đúc" : "Nhận"}
      </Button>
    </div>
  );
}

/** Tu sĩ cử động như trong trận; đổi `hit` là ra đòn một lần. */
function Doll({
  id,
  look,
  hit,
}: {
  id: string;
  look: { robe: boolean; weapon: boolean };
  hit: number;
}) {
  const [f, setF] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const idle = dollFrames(id, "idle");
    const attack = dollFrames(id, "attack");
    let i = 0;
    let t = 0;
    const rest = () => {
      setF(idle[i++ % idle.length] ?? 0);
      t = window.setTimeout(rest, 1000 / dollAnim(id, "idle").fps);
    };
    // Chậm hơn trong trận để nhìn rõ.
    const strike = () => {
      if (i >= attack.length) {
        i = 0;
        rest();
        return;
      }
      setF(attack[i++] ?? 0);
      t = window.setTimeout(strike, 110);
    };
    if (hit) strike();
    else rest();
    return () => clearTimeout(t);
  }, [id, hit]);
  return <WornCharacter character={id} look={look} frame={f} zoom={3} />;
}

function Slot({
  on,
  legend,
  name,
  value,
  onClick,
}: {
  on: boolean;
  legend?: boolean;
  name: string;
  value: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`px-btn flex h-[56px] items-center gap-0.5 px-1 text-left leading-none ${on ? "bg-on" : "bg-panel"}`}
      style={{
        ["--px-c" as string]: legend ? RED : on ? "var(--color-gold)" : "var(--color-line)",
      }}
    >
      <span className="flex min-w-0 flex-col gap-1 whitespace-nowrap text-base leading-none tracking-[-0.8px]">
        <span className={legend ? "text-[#ff8f7f]" : "text-muted"}>{name}</span>
        <span className="truncate">{value}</span>
      </span>
    </button>
  );
}
