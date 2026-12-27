import {
  characterRow,
  lookOf,
  AFFIXES,
  characterSheet,
  ENHANCE_MAIN_PER_LEVEL,
  type EnhanceResult,
  enhanceCost,
  enhanceFailChance,
  GAME_DATA,
  GEAR_ELEMENT,
  GEAR_SLOTS,
  GEAR_STAT_INFO,
  type GearSlot,
  type GearStat,
  gearWith,
  type ItemView,
  MAX_ENHANCE,
  powerWith,
  QUALITIES,
  type QualityId,
  salvageYield,
  setOf,
  type SalvageResult,
  SHEET_STATS,
  wornSets,
} from "@tt/shared";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { bestGear } from "../api/best-gear.ts";
import { api } from "../api/client.ts";
import { WornCharacter } from "../components/ui/WornCharacter.tsx";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { useInventory } from "../api/inventory.ts";
import { selectCharacter, useSelectedCharacter } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { GearDoll, SlotFace } from "../components/ui/GearDoll.tsx";
import { ElementTag, elementOf } from "../components/ui/Affinity.tsx";
import {
  GearSetButton,
  GearSetModal,
  setColor,
  SetSteps,
  WornSetsModal,
} from "../components/ui/GearSets.tsx";
import { ItemCell, ItemFace, WearerBadge } from "../components/ui/ItemCell.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { Segmented } from "../components/ui/Segmented.tsx";
import { Select } from "../components/ui/Select.tsx";
import { CharacterIcon, ItemIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import { Shine } from "../components/ui/Shine.tsx";
import { DanDuocList } from "./DanDuocList.tsx";
import { DanLoList } from "./DanLoList.tsx";
import { setSteps } from "./gear-set-text.ts";
import { fmtSheet, SHEET_STAT_INFO } from "./sheet-text.ts";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const quality = (id: string) => QUALITIES.find((q) => q.id === id);
const template = (id: string) => GAME_DATA.gearTemplates.find((t) => t.id === id);
const slotName = (s: string) => GEAR_SLOTS.find((x) => x.id === s)?.name ?? s;

export function fmtStat(stat: GearStat, value: number): string {
  const info = GEAR_STAT_INFO[stat];
  const v = Math.round(value * 10) / 10;
  return `${info.name} ${v < 0 ? "−" : "+"}${Math.abs(v).toLocaleString("vi-VN")}${info.pct ? "%" : ""}`;
}

/** Lệnh ở màn này đều làm đổi túi đồ. */
const BAG = { items: true };

type SortKey = "quality" | "power" | "level";

/** Các mốc hiệu ứng bộ mà `to` đạt còn `from` thì chưa. */
function setsReached(from: readonly ItemView[], to: readonly ItemView[]) {
  const had = wornSets(from, GAME_DATA);
  return wornSets(to, GAME_DATA).flatMap(({ set, count }) => {
    const before = had.find((x) => x.set === set)?.count ?? 0;
    return setSteps(set)
      .filter((s) => count >= s.need && before < s.need)
      .map((s) => ({ set, ...s }));
  });
}

/** Màn Hành trang (mục 2.7): túi đồ lọc theo nhóm và phẩm, xem trước chỉ số khi mặc. */
export function HanhTrangPage() {
  const player = usePlayer();
  const { act, refresh } = useGame();
  const { items, error, load } = useInventory();
  const characterId = useSelectedCharacter(player);
  const [params, setParams] = useSearchParams();
  // Màn Tu sĩ mở thẳng một món (?mon=) hoặc một ô trống (?slot=).
  const [slot, setSlot] = useState<GearSlot | null>(
    () => GEAR_SLOTS.find((s) => s.id === params.get("slot"))?.id ?? null,
  );
  const [q, setQ] = useState<QualityId | "">("");
  const [sort, setSort] = useState<SortKey>("quality");
  const [openId, setOpenId] = useState<string | null>(() => params.get("mon"));
  const [setsOpen, setSetsOpen] = useState(false);
  const [setId, setSetId] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [view, setView] = useState<"gear" | "pills" | "herbs" | "furnaces">("gear");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const worn = useMemo(
    () => (items ?? []).filter((i) => i.equippedBy === characterId),
    [items, characterId],
  );
  /** Lực chiến nếu mặc từng món, cho mũi tên và cách xếp theo lực chiến. */
  const powers = useMemo(() => {
    if (!player || !items) return null;
    return {
      now: powerWith(player, characterId, worn, GAME_DATA),
      of: new Map(
        items.map((i) => [i.id, powerWith(player, characterId, gearWith(worn, i), GAME_DATA)]),
      ),
    };
  }, [player, items, worn, characterId]);

  /** Món nút Mặc nhanh sẽ mặc; món ghép bộ có thể chỉ đáng giá khi mặc cùng nhau. */
  const picks = useMemo(
    () => (player && items ? bestGear(player, characterId, items) : []),
    [player, items, characterId],
  );

  if (!player) return null;
  const look = lookOf(characterId, characterRow(player, characterId).wardrobe);
  const tier = (i: ItemView) => quality(i.quality)?.tier ?? 0;
  const power = (i: ItemView) => powers?.of.get(i.id) ?? 0;
  const bag = (items ?? [])
    // Đồ tu sĩ này đang mặc đã nằm ở hình nhân, nên túi chỉ còn đồ chưa mặc; đồ của tu sĩ khác xếp cuối.
    .filter((i) => i.equippedBy !== characterId && (!q || i.quality === q))
    .sort(
      (a, b) =>
        Number(a.equippedBy !== null) - Number(b.equippedBy !== null) ||
        (sort === "power" ? power(b) - power(a) : 0) ||
        (sort === "level" ? b.itemLevel - a.itemLevel : 0) ||
        tier(b) - tier(a) ||
        b.itemLevel - a.itemLevel,
    );
  const betterThanNow = (i: ItemView) =>
    !i.equippedBy && (power(i) > (powers?.now ?? Infinity) || picks.includes(i));
  const betterSlots = new Set((items ?? []).filter(betterThanNow).map((i) => i.slot));
  const open = items?.find((i) => i.id === openId) ?? null;
  /** Đồ mặc được vào một ô, món mạnh nhất trước; đồ của tu sĩ khác xếp cuối. */
  const choices = (s: GearSlot) =>
    (items ?? [])
      .filter((i) => i.slot === s && i.equippedBy !== characterId)
      .sort(
        (a, b) =>
          Number(a.equippedBy !== null) - Number(b.equippedBy !== null) || power(b) - power(a),
      );
  /** Đóng bảng thì bỏ luôn phần ?mon=, ?slot= để tải lại trang không mở lại. */
  const clearLink = () => {
    if (params.size > 0) setParams({}, { replace: true });
  };
  const pickSlot = (s: GearSlot) => {
    const item = worn.find((i) => i.slot === s);
    if (item) setOpenId(item.id);
    else setSlot(s);
  };

  const equipBest = () => {
    if (picks.length === 0) {
      setMsg("Đang mặc bộ tốt nhất rồi.");
      return;
    }
    setBusy(true);
    setMsg(null);
    (async () => {
      try {
        // Mỗi món một ô riêng nên gửi cùng lúc được; món cuối gửi sau để nhận về túi đã đủ thay đổi.
        const wear = (i: ItemView) =>
          [`/characters/${characterId}/equip`, { itemId: i.id }] as const;
        const last = picks[picks.length - 1] as ItemView;
        const sent = await Promise.allSettled(
          picks.slice(0, -1).map((i) => api("POST", ...wear(i))),
        );
        await act(...wear(last), BAG);
        const failed = sent.find((s) => s.status === "rejected");
        if (failed) throw failed.reason;
        const now = picks.reduce<readonly ItemView[]>(gearWith, worn);
        const full = setsReached(worn, now).map((x) => `${x.need} món bộ ${x.set.name}`);
        setMsg(
          `Đã mặc ${picks.length} món tốt hơn${full.length > 0 ? `, đủ ${full.join(" và ")}` : ""}.`,
        );
      } catch (e) {
        setMsg(errText(e));
        // Lỗi giữa chừng thì vài món đã mặc: vẫn tải lại.
        await Promise.all([load(), refresh()]);
      }
    })().finally(() => setBusy(false));
  };

  return (
    <div className="flex flex-col gap-3 p-3">
      <h1 className="sr-only">Hành trang</h1>
      <Segmented
        label="Mục"
        options={[
          ["gear", "Trang bị"],
          ["pills", "Đan dược"],
          ["herbs", "Thảo dược"],
          ["furnaces", "Đan lô"],
        ]}
        value={view}
        onChange={setView}
      />

      {view === "furnaces" ? (
        <DanLoList />
      ) : view !== "gear" ? (
        <DanDuocList show={view} />
      ) : (
        <>
          <CharacterTabs player={player} selected={characterId} />
          <GearDoll worn={worn} better={betterSlots} onPick={pickSlot}>
            <div>
              <h2 className="m-0 text-2xl font-normal leading-none text-gold">
                {GAME_DATA.characters.find((c) => c.id === characterId)?.name}
              </h2>
              <p className="m-0 mt-1 text-base leading-none text-muted">
                Đang mặc {worn.length}/{GEAR_SLOTS.length}
              </p>
            </div>
            {/* Vũ khí truyền thuyết cao hơn đầu nên vẽ nhỏ lại, chừa chỗ cho hai dòng chữ ở trên. */}
            <span className={look.weapon ? "mb-1 mt-7 leading-none" : "contents"}>
              <WornCharacter character={characterId} look={look} zoom={look.weapon ? 2 : 3} />
            </span>
            <GearSetButton worn={worn} onClick={() => setSetsOpen(true)} />
            <div className="flex w-full flex-col gap-1.5">
              <p className="m-0 text-lg leading-none text-gold">
                Lực chiến
                <br />
                {powers ? powers.now.toLocaleString("vi-VN") : "…"}
              </p>
              <Button
                variant="primary"
                className="whitespace-nowrap px-0! text-lg leading-none"
                disabled={busy || !items?.length}
                onClick={equipBest}
              >
                Mặc nhanh
              </Button>
            </div>
          </GearDoll>
          {msg ? (
            <p role="status" className="m-0 text-lg text-gold">
              {msg}
            </p>
          ) : null}
          {error ? <Card className="text-lg text-[#f87171]">{error}</Card> : null}
          <div className="grid grid-cols-[1fr_1fr_1fr] items-center gap-1.5">
            <Select<QualityId | "">
              label="Lọc theo phẩm"
              value={q}
              onChange={setQ}
              options={[
                { value: "", label: "Mọi phẩm" },
                ...QUALITIES.map((x) => ({ value: x.id, label: x.name, color: x.color })),
              ]}
            />
            <Select<SortKey>
              label="Xếp theo"
              value={sort}
              onChange={setSort}
              options={[
                { value: "quality", label: "Phẩm cao" },
                { value: "power", label: "Lực chiến" },
                { value: "level", label: "Cấp đồ" },
              ]}
            />
            <Button className="whitespace-nowrap px-0! text-lg" onClick={() => setBulkOpen(true)}>
              Phân giải
            </Button>
          </div>
          <h2 className="m-0 text-lg font-normal leading-none text-muted">
            Trong túi: {bag.length} món
          </h2>
          {items === null ? (
            error ? null : (
              <p className="m-0 text-muted">Đang mở túi…</p>
            )
          ) : bag.length === 0 ? (
            <p className="m-0 text-lg text-muted">
              {items.length === 0
                ? "Túi trống. Hạ tinh anh, boss hoặc mở rương để có đồ."
                : "Không có món nào khớp bộ lọc."}
            </p>
          ) : (
            <section aria-label="Túi đồ" className="grid grid-cols-5 gap-2">
              {bag.map((it) => (
                <ItemCell
                  key={it.id}
                  item={it}
                  large
                  better={betterThanNow(it)}
                  onClick={() => setOpenId(it.id)}
                />
              ))}
            </section>
          )}
        </>
      )}

      {slot && items && !open ? (
        <SlotPicker
          slot={slot}
          items={choices(slot)}
          better={betterThanNow}
          onItem={setOpenId}
          onClose={() => {
            setSlot(null);
            clearLink();
          }}
        />
      ) : null}
      {setsOpen && !setId && !open && !slot ? (
        <WornSetsModal
          items={items ?? []}
          characterId={characterId}
          onOpen={setSetId}
          onClose={() => setSetsOpen(false)}
        />
      ) : null}
      {setId && !open && !slot ? (
        <GearSetModal
          setId={setId}
          items={items ?? []}
          characterId={characterId}
          onSet={setSetId}
          onItem={setOpenId}
          onClose={() => setSetId(null)}
        />
      ) : null}
      {open ? (
        <ItemDetail
          key={open.id}
          item={open}
          player={player}
          characterId={characterId}
          worn={worn}
          spares={choices(open.slot).filter((i) => !i.equippedBy).length}
          onSwap={() => {
            setSlot(open.slot);
            setOpenId(null);
          }}
          onClose={() => {
            setOpenId(null);
            // Mặc xong thì về thẳng hành trang; chỉ xem thử thì quay lại danh sách chọn món.
            if (open.equippedBy === characterId) setSlot(null);
            clearLink();
          }}
        />
      ) : null}
      <BulkSalvage open={bulkOpen} items={items ?? []} onClose={() => setBulkOpen(false)} />
    </div>
  );
}

/** Hàng chân dung để đổi tu sĩ: kho chung, nhưng mỗi tu sĩ mặc bộ riêng. */
function CharacterTabs({ player, selected }: { player: Player; selected: string }) {
  const list = player.characters.filter((c) => c.unlocked);
  if (list.length < 2) return null;
  return (
    <div role="group" aria-label="Xem đồ của tu sĩ" className="flex gap-1.5 overflow-x-auto">
      {list.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-label={GAME_DATA.characters.find((d) => d.id === c.id)?.name ?? c.id}
          aria-pressed={c.id === selected}
          onClick={() => selectCharacter(c.id)}
          className={`px-frame grid h-11 min-w-12 flex-1 place-items-center ${
            c.id === selected ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel"
          }`}
        >
          <CharacterIcon character={c.id} />
        </button>
      ))}
    </div>
  );
}

/** Chọn món cho một ô: mọi món cùng loại trong túi, bấm vào để so với đồ đang mặc. */
function SlotPicker({
  slot,
  items,
  better,
  onItem,
  onClose,
}: {
  slot: GearSlot;
  items: readonly ItemView[];
  better: (item: ItemView) => boolean;
  onItem: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal open title={`Chọn ${slotName(slot).toLowerCase()}`} onClose={onClose}>
      {items.length === 0 ? (
        <p className="m-0 text-lg leading-tight text-muted">
          Trong túi chưa có món nào cho ô này. Hạ tinh anh, boss hoặc mở rương để có đồ.
        </p>
      ) : (
        <div className="grid grid-cols-5 gap-2">
          {items.map((it) => (
            <ItemCell
              key={it.id}
              item={it}
              large
              better={better(it)}
              onClick={() => onItem(it.id)}
            />
          ))}
        </div>
      )}
    </Modal>
  );
}

function ItemDetail({
  item,
  player,
  characterId,
  worn,
  spares,
  onSwap,
  onClose,
}: {
  item: ItemView;
  player: Player;
  characterId: string;
  worn: readonly ItemView[];
  /** Số món khác trong túi mặc được vào ô này. */
  spares: number;
  onSwap: () => void;
  onClose: () => void;
}) {
  const { act } = useGame();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmSalvage, setConfirmSalvage] = useState(false);
  const wallet = player.currencies;
  const t = template(item.templateId);
  const qq = quality(item.quality);
  const mine = item.equippedBy === characterId;
  const who = GAME_DATA.characters.find((c) => c.id === characterId)?.name ?? "";
  const otherWearer =
    item.equippedBy && !mine
      ? GAME_DATA.characters.find((c) => c.id === item.equippedBy)?.name
      : null;
  const current = worn.find((g) => g.slot === item.slot);
  const cost = enhanceCost(item.enhanceLevel, item.quality);
  const fail = enhanceFailChance(item.enhanceLevel);
  const canPay =
    (wallet["tinh-thiet"] ?? 0) >= cost.tinhThiet && (wallet["linh-thach"] ?? 0) >= cost.linhThach;
  const maxed = item.enhanceLevel >= MAX_ENHANCE;
  const mult = 1 + ENHANCE_MAIN_PER_LEVEL * item.enhanceLevel;

  // Chỉ số cả người trước và sau khi mặc món này; món đang mặc thì không so sánh.
  const now = characterSheet(player, characterId, worn, GAME_DATA);
  const after = gearWith(worn, item);
  const next = characterSheet(player, characterId, after, GAME_DATA);
  const set = setOf(item.templateId, GAME_DATA);
  const setCount = wornSets(worn, GAME_DATA).find((x) => x.set === set)?.count ?? 0;
  const gained = setsReached(worn, after);
  const lost = setsReached(after, worn);
  const changed = SHEET_STATS.filter((s) => now.values[s] !== next.values[s]);

  const run = (fn: () => Promise<string | null>) => {
    setBusy(true);
    setMsg(null);
    setConfirmSalvage(false);
    fn()
      .then((m) => {
        setMsg(m);
      })
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <Modal
      open
      title={`${t?.name ?? item.templateId}${item.enhanceLevel ? ` +${item.enhanceLevel}` : ""}`}
      onClose={onClose}
    >
      <div className="flex flex-col gap-3 text-lg">
        <div className="flex items-center gap-3">
          <span
            className="px-frame relative grid shrink-0 place-items-center p-1"
            style={{
              ["--px-c" as string]: qq?.color,
              backgroundColor: `color-mix(in srgb, ${qq?.color} 16%, var(--color-panel-2))`,
            }}
          >
            <ItemIcon item={item.templateId} zoom={2} />
            <Shine quality={item.quality} seed={String(item.id)} />
          </span>
          <div className="flex min-w-0 flex-col leading-tight">
            <span className="text-muted">
              <span style={{ color: qq?.color }}>{qq?.name}</span> · {slotName(item.slot)} · cấp đồ{" "}
              {item.itemLevel}
            </span>
            {item.main.map((m) => (
              <span key={m.stat}>{fmtStat(m.stat, m.value * mult)}</span>
            ))}
            {t?.skill ? (
              <span className="text-jade">
                Thần thông: {GAME_DATA.activeSkills.find((s) => s.id === t.skill)?.name}
              </span>
            ) : null}
          </div>
        </div>
        {item.affixes.length > 0 ? (
          <div className="flex flex-col leading-tight text-[#93c5fd]">
            {item.affixes.map((a) => (
              <span key={a.id}>
                {AFFIXES.find((x) => x.id === a.id)?.name}: {fmtStat(a.stat, a.value)}
              </span>
            ))}
          </div>
        ) : null}
        {item.talent ? (
          <p className="m-0 text-gold">
            {GAME_DATA.godTalents.find((x) => x.id === item.talent)?.name}:{" "}
            {GAME_DATA.godTalents.find((x) => x.id === item.talent)?.desc}
          </p>
        ) : null}

        {item.element ? (
          <p className="m-0">
            Hệ <ElementTag id={item.element} />:{" "}
            {item.element === elementOf(characterId) ? (
              <span className="text-jade">
                cùng hệ {who}, Công +{GEAR_ELEMENT.atkPct}% (tính tối đa {GEAR_ELEMENT.maxPieces}{" "}
                món)
              </span>
            ) : (
              <span className="text-muted">khác hệ {who}, không cộng gì</span>
            )}
          </p>
        ) : null}

        {set ? (
          <section aria-label={`Bộ ${set.name}`} className="px-inset flex flex-col gap-1 p-2">
            <h3
              className="m-0 text-xl font-normal leading-none"
              style={{ color: setColor(set.id) }}
            >
              Bộ {set.name}{" "}
              <span className="text-base text-muted">
                {mine ? "" : `${who} `}đang mặc {setCount}/4
              </span>
            </h3>
            <SetSteps set={set} count={setCount} />
          </section>
        ) : null}

        {mine || otherWearer ? (
          <p className="m-0 flex items-center gap-2">
            <WearerBadge character={item.equippedBy ?? ""} />
            {mine ? who : otherWearer} đang mặc món này.
          </p>
        ) : (
          <div className="flex items-center justify-center gap-3 text-base leading-none text-muted">
            <span>{current ? "Đang mặc" : "Ô trống"}</span>
            <span className="w-12">
              <SlotFace slot={item.slot} item={current} />
            </span>
            <span className="text-2xl text-gold">→</span>
            <span className="w-12">
              <ItemFace item={item} />
            </span>
            <span>Món này</span>
          </div>
        )}

        {mine ? null : (
          <section className="px-inset p-2">
            <h3 className="m-0 flex justify-between text-xl font-normal text-gold">
              <span>Lực chiến nếu mặc</span>
              <span>
                {now.power.toLocaleString("vi-VN")} → {next.power.toLocaleString("vi-VN")}
              </span>
            </h3>
            {gained.map((x) => (
              <p key={`+${x.set.id}${x.need}`} className="m-0 leading-tight text-jade">
                Có hiệu ứng {x.need} món bộ {x.set.name}
              </p>
            ))}
            {lost.map((x) => (
              <p key={`-${x.set.id}${x.need}`} className="m-0 leading-tight text-[#ff8f85]">
                Mất hiệu ứng {x.need} món bộ {x.set.name}
              </p>
            ))}
            {changed.map((s) => {
              const up = next.values[s] > now.values[s];
              return (
                <p key={s} className="m-0 flex items-center gap-2 leading-7">
                  <SmallIcon icon={SHEET_STAT_INFO[s].icon} />
                  <span className="flex-1 text-muted">{SHEET_STAT_INFO[s].name}</span>
                  <span>
                    <span className="text-muted">{fmtSheet(s, now.values[s])} → </span>
                    <span className={up ? "text-jade" : "text-[#ff8f85]"}>
                      {fmtSheet(s, next.values[s])}
                    </span>
                  </span>
                </p>
              );
            })}
          </section>
        )}

        {msg ? (
          <p role="status" className="m-0 text-gold">
            {msg}
          </p>
        ) : null}

        <div className="flex gap-2">
          {mine && spares > 0 ? (
            <Button
              variant="primary"
              className="min-h-13 flex-1 text-2xl"
              disabled={busy}
              onClick={onSwap}
            >
              Đổi món ({spares})
            </Button>
          ) : null}
          <Button
            variant={mine ? "secondary" : "primary"}
            className="min-h-13 flex-1 text-2xl"
            disabled={busy || otherWearer !== null}
            onClick={() =>
              run(async () => {
                if (mine) {
                  await act(`/characters/${characterId}/unequip`, { slot: item.slot }, BAG);
                  return "Đã tháo.";
                }
                await act(`/characters/${characterId}/equip`, { itemId: item.id }, BAG);
                return "Đã mặc.";
              })
            }
          >
            {mine ? "Tháo" : `Mặc cho ${who}`}
          </Button>
        </div>
        {maxed ? null : (
          <section className="px-inset p-2">
            <h3 className="m-0 flex justify-between text-xl font-normal text-gold">
              <span>
                Cường hóa +{item.enhanceLevel} → +{item.enhanceLevel + 1}
              </span>
              <span className={fail > 0 ? "text-gold" : "text-jade"}>
                {Math.round((1 - fail) * 100)}% thành công
              </span>
            </h3>
            <p className="m-0 leading-tight">
              Tốn {cost.tinhThiet} tinh thiết, {cost.linhThach.toLocaleString("vi-VN")} linh thạch.
            </p>
            {fail > 0 ? (
              <p className="m-0 leading-tight text-muted">
                {Math.round(fail * 100)}% thất bại, chỉ mất nguyên liệu.
              </p>
            ) : null}
          </section>
        )}
        <div className="grid grid-cols-3 gap-2">
          <Button
            variant="gold"
            className="whitespace-nowrap px-0! text-lg"
            disabled={busy || item.locked || maxed || !canPay}
            onClick={() =>
              run(async () => {
                const r = await act<EnhanceResult>(`/items/${item.id}/enhance`, undefined, BAG);
                return r.success
                  ? `Cường hóa thành công: +${r.item.enhanceLevel}`
                  : "Cường hóa thất bại, mất nguyên liệu.";
              })
            }
          >
            Cường hóa
          </Button>
          <Button
            className="whitespace-nowrap px-0! text-lg"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await act(`/items/${item.id}/lock`, { locked: !item.locked }, BAG);
                return item.locked ? "Đã mở khóa." : "Đã khóa.";
              })
            }
          >
            {item.locked ? "Mở khóa" : "Khóa"}
          </Button>
          <Button
            className="whitespace-nowrap px-0! text-lg"
            variant={confirmSalvage ? "danger" : "secondary"}
            disabled={busy || item.locked || item.equippedBy !== null}
            onClick={() => {
              if (!confirmSalvage) {
                setConfirmSalvage(true);
                return;
              }
              run(async () => {
                await act<SalvageResult>("/items/salvage", { ids: [item.id] }, BAG);
                onClose();
                return null;
              });
            }}
          >
            {confirmSalvage ? "Chắc chắn?" : "Phân giải"}
          </Button>
        </div>
        <p className="m-0 text-base text-muted">
          {maxed ? "Đã cường hóa tối đa. " : null}
          Phân giải ra {salvageYield(item.quality, item.enhanceLevel)} tinh thiết.
          {item.locked ? " Đồ khóa không cường hóa, phân giải được." : ""}
        </p>
      </div>
    </Modal>
  );
}

function BulkSalvage({
  open,
  items,
  onClose,
}: {
  open: boolean;
  items: ItemView[];
  onClose: () => void;
}) {
  const { act } = useGame();
  const [below, setBelow] = useState<QualityId>("linh");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const tier = quality(below)?.tier ?? 0;
  const targets = items.filter(
    (i) => (quality(i.quality)?.tier ?? 0) < tier && !i.locked && !i.equippedBy,
  );
  const special = targets.filter((i) => i.element || setOf(i.templateId, GAME_DATA)).length;
  const gain = targets.reduce((s, i) => s + salvageYield(i.quality, i.enhanceLevel), 0);
  return (
    <Modal open={open} title="Phân giải hàng loạt" onClose={onClose}>
      <div className="flex flex-col gap-2 text-lg">
        <div className="flex flex-col gap-1">
          Mọi món dưới phẩm
          <Select<QualityId>
            label="Phân giải mọi món dưới phẩm"
            value={below}
            onChange={setBelow}
            options={QUALITIES.slice(1).map((x) => ({
              value: x.id,
              label: x.name,
              color: x.color,
            }))}
          />
        </div>
        <p className="m-0 text-muted">
          {targets.length} món (bỏ qua đồ khóa và đồ đang mặc), nhận {gain} tinh thiết.
        </p>
        {special > 0 ? (
          <p className="m-0 text-gold">
            Trong đó có {special} món thuộc bộ hoặc có hệ. Món nào muốn để dành thì khóa lại trước.
          </p>
        ) : null}
        {msg ? <p className="m-0 text-gold">{msg}</p> : null}
        <Button
          variant="gold"
          disabled={busy || targets.length === 0}
          onClick={() => {
            setBusy(true);
            act<SalvageResult>("/items/salvage", { belowQuality: below }, BAG)
              .then((r) => {
                setMsg(`Đã phân giải ${r.salvaged} món, nhận ${r.tinhThiet} tinh thiết.`);
              })
              .catch((e: unknown) => setMsg(errText(e)))
              .finally(() => setBusy(false));
          }}
        >
          Phân giải {targets.length} món
        </Button>
      </div>
    </Modal>
  );
}
