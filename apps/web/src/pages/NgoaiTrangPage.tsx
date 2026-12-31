import {
  auraById,
  type CharacterRow,
  characterRow,
  cosmeticById,
  type CosmeticContext,
  type CosmeticKind,
  COSMETIC_NAMES,
  cosmeticLevel,
  type CosmeticNeed,
  cosmeticsOf,
  cosmeticStep,
  difficultyOf,
  GAME_DATA,
  highestRealm,
  legendaryStep,
  type Look,
  lookOf,
  unlockNameAt,
  outfitLevels,
  outfitsOf,
  OUTFIT_TIERS,
  outfitWith,
  phantomById,
  phantomStep,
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
import { SubScreen } from "../components/ui/Kit.tsx";
import { PixelIcon } from "../components/ui/PixelIcon.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { homeStyle, SCENE_FLOOR, STAGE, useSceneZoom } from "../components/ui/Screen.tsx";
import { CharacterIcon, OutfitIcon } from "../components/ui/SheetIcon.tsx";
import { WornCharacter } from "../components/ui/WornCharacter.tsx";
import { dollAnim, dollFrames } from "../game/doll-anim.ts";
import { PHANTOM, phantomTexture, TRAIL, trailTexture, wingTexture } from "../game/outfit-art.ts";
import { procText } from "./proc-text.ts";
import { type Tab, type Trying, tryOn, withSet } from "./thu-do.ts";

const RED = "#ff6b57";
const vn = (n: number) => n.toLocaleString("vi-VN");

const TABS: readonly { id: Tab; name: string }[] = [
  { id: "robe", name: "Pháp y" },
  { id: "weapon", name: "Vũ khí" },
  { id: "phantom", name: "Pháp tướng" },
  { id: "aura", name: "Hào quang" },
  { id: "wing", name: "Cánh" },
  { id: "trail", name: "Vệt chân" },
];
const isCosmetic = (t: Tab): t is CosmeticKind => t === "aura" || t === "wing" || t === "trail";

/** Cỡ và chỗ đặt hào quang quanh tu sĩ phóng 3 lần, tính từ chân. */
const AURA_AT: Readonly<Record<string, { zoom: number; bottom: number }>> = {
  "phap-tran": { zoom: 1.5, bottom: -20 },
  "u-minh": { zoom: 2, bottom: 0 },
  "tuyet-vu": { zoom: 1.5, bottom: 0 },
  "loi-quang": { zoom: 2, bottom: 2 },
  "linh-diep": { zoom: 1.5, bottom: 25 },
  "phat-quang": { zoom: 2, bottom: 82 },
  "nhat-thuc": { zoom: 2, bottom: 0 },
  "linh-hoa": { zoom: 2, bottom: 0 },
  "van-vu": { zoom: 1, bottom: -10 },
  "thong-thien": { zoom: 2, bottom: 0 },
  "linh-ngu": { zoom: 2, bottom: 0 },
};
/** Chỗ các dấu chân mẫu so với chân tu sĩ, xa dần thì mờ dần. */
const STEPS = [34, 66, 98, 130] as const;

function needText(n: CosmeticNeed): string {
  switch (n.kind) {
    case "daoTam":
      return `Hoàn thành ${n.count} thử thách Đạo tâm, tính chung mọi tu sĩ`;
    case "tower":
      return `Leo Thông Thiên Tháp tới tầng ${n.floor}`;
    case "zone": {
      const zone = GAME_DATA.zones.find((z) => z.id === n.zoneId)?.name ?? "";
      return `Phá đảo ${zone} ở ${difficultyOf(n.from)?.name ?? ""} trở lên`;
    }
    case "buy":
      return `Đổi bằng ${vn(n.spiritStones)} linh thạch`;
  }
}

const cosmeticContext = (player: Player): CosmeticContext => ({
  realmLevel: highestRealm(player),
  daoTam: player.characters.reduce((s, c) => s + c.daoTam.length, 0),
  towerFloor: player.records.towerFloor,
  zones: player.zones,
  spiritStones: player.currencies["linh-thach"] ?? 0,
});

/** Số món nhận được ngay ở từng ô của một tu sĩ. Món mua bằng linh thạch không nhắc. */
function readyIn(player: Player, row: CharacterRow): Record<Tab, number> {
  const { owned } = row.wardrobe;
  const ctx = cosmeticContext(player);
  const n: Record<Tab, number> = { robe: 0, weapon: 0, phantom: 0, aura: 0, wing: 0, trail: 0 };
  for (const set of outfitsOf(row.id)) {
    const add = (tab: Tab, id: string, s: UnlockStep) => {
      if (s.ready && !owned.includes(id)) n[tab]++;
    };
    add("robe", set.robe.id, robeStep(set, row.realmLevel, row.daoTam.length));
    add("weapon", set.weapon.id, legendaryStep(set, row.realmLevel, row.wardrobe));
    for (const p of set.phantoms) add("phantom", p.id, phantomStep(set, row.wardrobe, p.id));
  }
  for (const kind of ["aura", "wing", "trail"] as const)
    n[kind] = cosmeticsOf(kind).filter(
      (c) => c.need.kind !== "buy" && !player.auras.includes(c.id) && cosmeticStep(c, ctx).ready,
    ).length;
  return n;
}
export const outfitsReady = (player: Player, row: CharacterRow): number =>
  row.unlocked ? Object.values(readyIn(player, row)).reduce((a, b) => a + b, 0) : 0;

/** Màn Ngoại trang: xem thử, nhận và mặc pháp y, vũ khí truyền thuyết và đồ dùng chung. */
export function NgoaiTrangPage() {
  const { id = "" } = useParams();
  const player = usePlayer();
  const navigate = useNavigate();
  if (!player) return null;
  const row = characterRow(player, id);
  if (!row.unlocked || outfitsOf(id).length === 0) return <Navigate to="/tu-si" replace />;
  const ids = GAME_DATA.characters
    .map((c) => c.id)
    .filter((x) => player.characters.some((c) => c.id === x && c.unlocked));
  const turn = (step: number) => {
    const to = around(ids, id, step);
    selectCharacter(to);
    void navigate(`/tu-si/${to}/ngoai-trang`, { replace: true });
  };
  return <TuDo key={id} player={player} row={row} ids={ids} turn={turn} />;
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
  ids,
  turn,
}: {
  player: Player;
  row: CharacterRow;
  ids: readonly string[];
  turn: (step: number) => void;
}) {
  const { act } = useGame();
  const id = row.id;
  const name = GAME_DATA.characters.find((c) => c.id === id)?.name ?? "";
  const worn = row.wardrobe;
  const { ref, zoom, big } = useSceneZoom<HTMLElement>(4);
  const [tab, setTab] = useState<Tab>("robe");
  const [trying, setTrying] = useState<Trying>({});
  const [hit, setHit] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sets = outfitsOf(id);
  const shown = { ...worn, ...trying };
  // Bấm xem vũ khí thì luôn cho thấy hình, kể cả khi đang ẩn.
  const look = lookOf(id, { ...shown, hideWeapon: worn.hideWeapon && !trying.weapon });
  const weaponSet = outfitWith(shown.weapon);
  /** Bộ nêu tên dưới hình: theo pháp y, không mặc thì theo vũ khí. */
  const set = outfitWith(shown.robe) ?? weaponSet;
  const parts = Number(shown.robe === set?.robe.id) + Number(shown.weapon === set?.weapon.id);
  const at = shown[tab];
  const isTrying = TABS.some((t) => shown[t.id] !== worn[t.id]);
  const ready = readyIn(player, row);

  const send = (call: Promise<unknown>, after?: () => void) => {
    setBusy(true);
    setError(null);
    call
      .then(() => after?.())
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setBusy(false));
  };
  const drop = (keys: readonly string[]) =>
    setTrying((old) => Object.fromEntries(Object.entries(old).filter(([k]) => !keys.includes(k))));
  const wear = (req: WearRequest) =>
    send(act(`/characters/${id}/wardrobe`, req), () => drop([tab, ...Object.keys(req)]));
  const claim = () => {
    if (!at) return;
    // Nhận đồ dùng chung xong thì bật luôn cho tu sĩ này; món khác thì server tự mặc.
    const done = isCosmetic(tab)
      ? act(`/auras/${at}/claim`).then(() => act(`/characters/${id}/wardrobe`, { [tab]: at }))
      : act(`/characters/${id}/wardrobe/claim`, { itemId: at });
    send(done, () => {
      drop(Object.keys(withSet(tab, at)));
      setHit((n) => n + 1);
    });
  };

  const has = (x: string | null) =>
    x === null || (isCosmetic(tab) ? player.auras : worn.owned).includes(x);
  const info = describe(tab, at, { player, row, owned: has(at) });
  const art = (key: string) => (
    <img
      src={assetUrl(`sprites/${key}.webp`)}
      alt=""
      className="h-full min-h-0 object-contain [image-rendering:pixelated]"
    />
  );
  const none = (name: string) => ({ id: null, name, face: <PixelIcon name="close" /> });
  const listOf: Record<Tab, () => { id: string | null; name: string; face: ReactNode }[]> = {
    robe: () => [
      { id: null, name: "Áo gốc", face: <CharacterIcon character={id} zoom={1.5} /> },
      ...sets.map((o) => ({
        id: o.robe.id,
        name: o.name,
        face: <OutfitIcon item={o.robe.id} zoom={1.5} />,
      })),
    ],
    weapon: () => [
      none("Không đeo"),
      ...sets.map((o) => ({
        id: o.weapon.id,
        name: o.weapon.short,
        face: <OutfitIcon item={o.weapon.id} zoom={1.5} />,
      })),
    ],
    phantom: () => [
      none("Tắt"),
      ...sets
        .flatMap((o) => o.phantoms)
        .map((p) => ({ id: p.id, name: p.name, face: art(phantomTexture(p.id)) })),
    ],
    aura: () => [
      none("Tắt"),
      ...cosmeticsOf("aura").map((a) => ({
        id: a.id,
        name: a.name,
        face: (
          <span className="absolute inset-0 overflow-hidden">
            <Fx
              name={auraById(a.id)?.fx ?? ""}
              loop
              // Mây ở mép trên của hình, để cỡ thật thì trong ô chỉ còn thấy mưa.
              zoom={a.id === "van-vu" ? 0.5 : 1}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
            />
          </span>
        ),
      })),
    ],
    wing: () => [
      none("Tắt"),
      ...cosmeticsOf("wing").map((c) => ({ id: c.id, name: c.name, face: art(wingTexture(c.id)) })),
    ],
    trail: () => [
      none("Tắt"),
      ...cosmeticsOf("trail").map((c) => ({
        id: c.id,
        name: c.name,
        face: (
          <img
            src={assetUrl(`sprites/${trailTexture(c.id)}.webp`)}
            alt=""
            className="[image-rendering:pixelated]"
            style={{ width: TRAIL.w * 3, height: TRAIL.h * 3 }}
          />
        ),
      })),
    ],
  };
  const cells = listOf[tab]();
  const aura = look.aura ? auraById(look.aura) : undefined;
  const auraAt = aura && (AURA_AT[aura.id] ?? { zoom: 2, bottom: 0 });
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
    <SubScreen split>
      <section
        ref={ref}
        aria-label={`${name} đang mặc`}
        className={`px-frame relative min-h-[190px] flex-1 [@media(max-height:700px)]:min-h-[164px] overflow-hidden ${STAGE}`}
        style={{
          ...homeStyle(id, zoom, "0a0d1470"),
          ...(big ? { backgroundPosition: "center bottom" } : {}),
        }}
      >
        <div
          className="absolute inset-x-0 bottom-[56px] origin-bottom [@media(max-height:700px)]:scale-[0.667] pad:scale-[1.667]!"
          // Khung lớn thì đứng đúng trên đài của cảnh.
          style={big ? { bottom: SCENE_FLOOR * zoom - 8 } : undefined}
        >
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
                backgroundImage: `url(${assetUrl(`sprites/${phantomTexture(look.phantom)}.webp`)})`,
                backgroundSize: "100% 100%",
                imageRendering: "pixelated",
              }}
            />
          ) : null}
          {look.trail
            ? STEPS.map((x, i) => (
                <img
                  key={x}
                  src={assetUrl(`sprites/${trailTexture(look.trail ?? "")}.webp`)}
                  alt=""
                  className="absolute left-1/2 [image-rendering:pixelated]"
                  style={{
                    width: TRAIL.w * 3,
                    height: TRAIL.h * 3,
                    marginLeft: x,
                    bottom: i % 2 ? -10 : -2,
                    opacity: 1 - i * 0.2,
                  }}
                />
              ))
            : null}
          {aura?.behind ? auraFx : null}
          <span className="relative mx-auto block w-24">
            <Doll id={id} look={look} hit={hit} />
          </span>
          {aura && !aura.behind ? auraFx : null}
          {hit && weaponSet && look.weapon ? (
            <Fx
              key={`f${hit}`}
              name={weaponSet.weapon.proc.fx}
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
            {set ? (
              <span>
                {set.name}{" "}
                <span className={parts === 2 ? "text-jade" : "text-muted"}>{parts}/2</span>
              </span>
            ) : (
              <span className="text-muted">Chưa mặc bộ nào</span>
            )}
            {look.phantom ? (
              <span className="text-gold">{phantomById(look.phantom)?.name}</span>
            ) : parts === 2 ? (
              <span className="text-muted [@media(max-width:389px)]:hidden">
                chưa bật pháp tướng
              </span>
            ) : null}
          </span>
          <button
            type="button"
            onClick={() => setHit(hit + 1)}
            className="px-btn h-11 shrink-0 whitespace-nowrap bg-panel px-2.5 pb-1 text-lg leading-none"
          >
            Thử chiêu
          </button>
        </div>
      </section>

      <div role="group" aria-label="Ô ngoại trang" className="flex shrink-0 gap-1">
        {TABS.map((t) => (
          <Slot
            key={t.id}
            on={tab === t.id}
            legend={t.id === "weapon"}
            name={t.name}
            worn={worn[t.id] !== null}
            ready={ready[t.id]}
            onClick={() => setTab(t.id)}
          />
        ))}
      </div>

      <div
        // Đổi ô thì cuộn lại từ đầu.
        key={tab}
        role="group"
        aria-label="Các món"
        className="grid shrink-0 snap-x grid-flow-col gap-1.5 overflow-x-auto"
        style={{
          gridAutoColumns:
            // Quá bốn món thì cuộn ngang, chừa món kế ló ra để thấy là còn nữa.
            cells.length > 4 ? "21.5%" : "calc((100% - 18px) / 4)",
        }}
      >
        {cells.map((x) => {
          const on = x.id === at;
          return (
            <button
              key={x.id ?? "khong"}
              type="button"
              aria-pressed={on}
              aria-label={has(x.id) ? x.name : `${x.name}, chưa có`}
              onClick={() => setTrying((old) => tryOn(old, tab, x.id))}
              className={`px-frame relative flex h-[74px] flex-col [@media(max-height:700px)]:h-[62px] items-center whitespace-nowrap ${on ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel-2"}`}
            >
              <span
                className={`relative grid min-h-0 w-full flex-1 place-items-center ${has(x.id) ? "" : "brightness-50"}`}
              >
                {x.face}
              </span>
              <span
                className={`text-base leading-[20px] ${cells.length > 3 ? "tracking-[-1px]" : ""} ${on ? "text-gold" : "text-muted"}`}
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
        className="px-frame flex h-[176px] shrink-0 ngang:min-h-[176px] ngang:flex-1 flex-col justify-between bg-panel p-2.5 text-lg leading-tight"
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
                onClick={() => wear(withSet(tab, at))}
              >
                {at === null && tab !== "robe" ? "Tháo ra" : "Mặc"}
              </Button>
            )}
          </div>
        )}
      </section>
    </SubScreen>
  );
}

/** Tên, mô tả và điều kiện của món đang xem. Món chưa có thì bớt một dòng, chừa chỗ cho điều kiện. */
function describe(
  tab: Tab,
  at: string | null,
  { player, row, owned }: { player: Player; row: CharacterRow; owned: boolean },
): Info {
  if (isCosmetic(tab)) {
    const item = at ? cosmeticById(at) : undefined;
    const kind = COSMETIC_NAMES[tab];
    if (!item) return { name: `Tắt ${kind}`, lines: ["Bấm một món để xem thử."], step: null };
    return {
      name: item.name,
      lines: ["Tu sĩ nào cũng dùng được, không cộng chỉ số."],
      step: owned ? null : cosmeticStep(item, cosmeticContext(player)),
      opens: `Mở khi có tu sĩ đạt ${unlockNameAt(cosmeticLevel(tab))}`,
      need: needText(item.need),
    };
  }
  const set = outfitWith(at);
  if (!at || !set) {
    const none: Record<typeof tab, [string, string]> = {
      robe: ["Áo gốc", "Áo lúc nhập môn, có sẵn."],
      weapon: ["Không đeo", "Ô riêng, không thay vũ khí ở Hành trang."],
      phantom: ["Tắt pháp tướng", "Bấm một pháp tướng để xem thử."],
    };
    return { name: none[tab][0], lines: [none[tab][1]], step: null };
  }
  const levels = outfitLevels(set);
  if (tab === "robe") {
    const step = robeStep(set, row.realmLevel, row.daoTam.length);
    return {
      name: set.robe.name,
      lines: owned ? [set.robe.desc, "Chỉ đổi hình, không cộng chỉ số."] : [set.robe.desc],
      step: owned ? null : step,
      opens: `Mở khi đạt ${unlockNameAt(levels.robe)}`,
      need: `Xong ${step.need} thử thách Đạo tâm`,
    };
  }
  if (tab === "weapon") {
    const { weapon } = set;
    const zone = GAME_DATA.zones.find((z) => z.id === weapon.huntZone)?.name;
    const { shardsRank } = OUTFIT_TIERS[set.tier];
    return {
      name: weapon.name,
      lines: [
        `${procText(weapon.proc)}.`,
        ...(owned ? [weapon.look] : zone ? [`${zone}: gấp đôi mảnh.`] : []),
      ],
      step: owned ? null : legendaryStep(set, row.realmLevel, row.wardrobe),
      opens: `Mở khi đạt ${unlockNameAt(levels.weapon)}`,
      need: `Mảnh từ boss bậc ${shardsRank} trở lên`,
    };
  }
  const p = phantomById(at);
  return {
    name: p?.name ?? "",
    lines: [`Hiện sau lưng khi mặc đủ bộ ${set.name}.`],
    step: owned ? null : phantomStep(set, row.wardrobe, at),
    opens: "Mở khi có đủ hai món",
    need: `Mặc đủ bộ, hạ boss từ bậc ${p?.rank ?? 0} trở lên`,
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
  look: Pick<Look, "robe" | "weapon" | "wing">;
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

/** Một ô ngoại trang: chấm xanh là đang mặc, số là món nhận được ngay. */
function Slot({
  on,
  legend,
  name,
  worn,
  ready,
  onClick,
}: {
  on: boolean;
  legend: boolean;
  name: string;
  worn: boolean;
  ready: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${name}${worn ? ", đang mặc" : ""}${ready ? `, nhận được ${ready}` : ""}`}
      onClick={onClick}
      className={`px-btn relative flex h-[44px] flex-auto items-center justify-center whitespace-nowrap px-0.5 pb-0.5 text-base leading-none tracking-[-1px] ${on ? "bg-on text-gold" : legend ? "bg-panel text-[#ff8f7f]" : "bg-panel"}`}
      style={{
        ["--px-c" as string]: legend ? RED : on ? "var(--color-gold)" : "var(--color-line)",
      }}
    >
      {name}
      {ready ? (
        <span className="absolute -right-0.5 -top-1 bg-gold px-1 text-base leading-4 text-[#2b1d05]">
          {ready}
        </span>
      ) : worn ? (
        <span className="absolute bottom-1 left-1/2 h-1 w-3 -translate-x-1/2 bg-jade" />
      ) : null}
    </button>
  );
}
