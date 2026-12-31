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
  type SheetStat,
  wornSets,
} from "@tt/shared";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { bestGear } from "../api/best-gear.ts";
import { api } from "../api/client.ts";
import { WornCharacter } from "../components/ui/WornCharacter.tsx";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { useInventory } from "../api/inventory.ts";
import { useSelectedCharacter } from "../app/selected-character.ts";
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
import { ItemCell, ItemFace } from "../components/ui/ItemCell.tsx";
import { Confirm, Kv, Price, Section } from "../components/ui/Kit.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { PagedGrid } from "../components/ui/PagedGrid.tsx";
import { Screen } from "../components/ui/Screen.tsx";
import { TabRow } from "../components/ui/TabRow.tsx";
import { Segmented } from "../components/ui/Segmented.tsx";
import { ItemIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import { Shine } from "../components/ui/Shine.tsx";
import { DanDuocList } from "./DanDuocList.tsx";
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
  const [filterOpen, setFilterOpen] = useState(false);
  const [view, setView] = useState<"gear" | "pills" | "herbs">("gear");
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

  /** Món nút Mặc tốt nhất sẽ mặc; món ghép bộ có thể chỉ đáng giá khi mặc cùng nhau. */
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
    <Screen>
      <h1 className="sr-only">Hành trang</h1>
      <Segmented
        label="Mục"
        options={[
          ["gear", "Trang bị"],
          ["pills", "Đan dược"],
          ["herbs", "Thảo dược"],
        ]}
        value={view}
        onChange={setView}
      />

      {view !== "gear" ? (
        <DanDuocList show={view} />
      ) : (
        <div className="contents ngang:flex ngang:min-h-0 ngang:flex-1 ngang:gap-4">
          <div className="contents ngang:flex ngang:w-[var(--cot-phai)] ngang:shrink-0 ngang:flex-col ngang:gap-3">
            <div className="px-frame shrink-0 bg-panel p-2 pad:p-4">
              <GearDoll worn={worn} better={betterSlots} onPick={pickSlot}>
                <WornCharacter character={characterId} look={look} zoom={look.weapon ? 2 : 3} />
                <GearSetButton worn={worn} onClick={() => setSetsOpen(true)} />
                <p className="m-0 text-base leading-tight text-muted">
                  Lực chiến
                  <span className="block text-2xl leading-none text-gold">
                    {powers ? powers.now.toLocaleString("vi-VN") : "…"}
                  </span>
                  Mặc {worn.length}/{GEAR_SLOTS.length}
                </p>
              </GearDoll>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                className="whitespace-nowrap px-3! text-lg"
                aria-haspopup="dialog"
                onClick={() => setFilterOpen(true)}
              >
                Lọc
                {q ? <span style={{ color: quality(q)?.color }}> · {quality(q)?.name}</span> : null}
              </Button>
              <span className="min-w-0 flex-1 truncate text-base text-muted">
                {bag.length}
                <span className="max-[380px]:hidden"> món</span>
              </span>
              <Button
                className="whitespace-nowrap px-2.5! text-lg"
                aria-haspopup="dialog"
                onClick={() => setBulkOpen(true)}
              >
                Phân giải
              </Button>
              <Button
                variant={picks.length > 0 ? "primary" : "secondary"}
                className="whitespace-nowrap px-2.5! text-lg"
                disabled={busy || !items?.length}
                onClick={equipBest}
              >
                Mặc tốt nhất
              </Button>
            </div>
            {msg ? (
              <p role="status" className="m-0 text-lg leading-tight text-gold">
                {msg}
              </p>
            ) : null}
          </div>
          <div className="contents ngang:flex ngang:min-w-0 ngang:flex-1 ngang:flex-col ngang:gap-2">
            {error ? <Card className="text-lg text-[#ff8f85]">{error}</Card> : null}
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
              <PagedGrid
                key={`${q}-${sort}`}
                label="Túi đồ"
                list={bag}
                cols={5}
                cell={92}
                row={66}
                fixed
                render={(it) => (
                  <ItemCell
                    key={it.id}
                    item={it}
                    large
                    better={betterThanNow(it)}
                    onClick={() => setOpenId(it.id)}
                  />
                )}
              />
            )}
          </div>
        </div>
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
      {bulkOpen ? <BulkSalvage items={items ?? []} onClose={() => setBulkOpen(false)} /> : null}
      <FilterModal
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        q={q}
        onQ={setQ}
        sort={sort}
        onSort={setSort}
      />
    </Screen>
  );
}

/** Lọc theo phẩm và cách xếp, gom vào một bảng để thanh công cụ chỉ còn một hàng. */
function FilterModal(props: {
  open: boolean;
  onClose: () => void;
  q: QualityId | "";
  onQ: (q: QualityId | "") => void;
  sort: SortKey;
  onSort: (s: SortKey) => void;
}) {
  const chip = (on: boolean) =>
    `px-frame min-h-11 whitespace-nowrap text-lg leading-none ${on ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel"}`;
  return (
    <Modal
      open={props.open}
      title="Lọc túi đồ"
      onClose={props.onClose}
      footer={
        <Button variant="primary" className="min-h-13 text-2xl" onClick={props.onClose}>
          Xong
        </Button>
      }
    >
      <div className="flex flex-col gap-2.5">
        <Section title="Phẩm" />
        <div role="group" aria-label="Lọc theo phẩm" className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            aria-pressed={props.q === ""}
            onClick={() => props.onQ("")}
            className={chip(props.q === "")}
          >
            Tất cả
          </button>
          {QUALITIES.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={props.q === x.id}
              onClick={() => props.onQ(x.id)}
              className={chip(props.q === x.id)}
              style={{ color: x.color }}
            >
              {x.name}
            </button>
          ))}
        </div>
        <Section title="Xếp theo" />
        <Segmented<SortKey>
          label="Xếp theo"
          options={[
            ["quality", "Phẩm cao"],
            ["power", "Lực chiến"],
            ["level", "Cấp đồ"],
          ]}
          value={props.sort}
          onChange={props.onSort}
        />
      </div>
    </Modal>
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
  const [tab, setTab] = useState<"so-sanh" | "cuong-hoa">("so-sanh");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmSalvage, setConfirmSalvage] = useState(false);
  const [all, setAll] = useState(false);
  const t = template(item.templateId);
  const mine = item.equippedBy === characterId;
  const who = GAME_DATA.characters.find((c) => c.id === characterId)?.name ?? "";
  const otherWearer =
    item.equippedBy && !mine
      ? GAME_DATA.characters.find((c) => c.id === item.equippedBy)?.name
      : null;
  const current = worn.find((g) => g.slot === item.slot);
  const wallet = player.currencies;
  const cost = enhanceCost(item.enhanceLevel, item.quality);
  const maxed = item.enhanceLevel >= MAX_ENHANCE;
  const canPay =
    (wallet["tinh-thiet"] ?? 0) >= cost.tinhThiet && (wallet["linh-thach"] ?? 0) >= cost.linhThach;
  const toSafe = safeSteps(item, wallet);

  // Chỉ số cả người trước và sau khi mặc món này; món đang mặc thì không so sánh.
  const now = characterSheet(player, characterId, worn, GAME_DATA);
  const after = gearWith(worn, item);
  const next = characterSheet(player, characterId, after, GAME_DATA);
  const gained = setsReached(worn, after);
  const lost = setsReached(after, worn);
  const change = (s: SheetStat) =>
    Math.abs(next.values[s] - now.values[s]) /
    Math.max(1, Math.abs(now.values[s]), Math.abs(next.values[s]));
  const changed = SHEET_STATS.filter((s) => now.values[s] !== next.values[s]).sort(
    (a, b) => change(b) - change(a),
  );
  const shown = all ? changed : changed.slice(0, 5);
  const gain = next.power - now.power;

  const run = (fn: () => Promise<string | null>) => {
    setBusy(true);
    setMsg(null);
    fn()
      .then((m) => {
        setMsg(m);
      })
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };
  const enhance = () => act<EnhanceResult>(`/items/${item.id}/enhance`, undefined, BAG);

  const compareFooter = (
    <div
      className={`grid gap-2 ${mine && spares === 0 ? "grid-cols-2" : "grid-cols-[1fr_1.1fr_1.6fr]"}`}
    >
      <Button
        className="min-h-14 whitespace-nowrap px-1!"
        disabled={busy}
        onClick={() =>
          run(async () => {
            await act(`/items/${item.id}/lock`, { locked: !item.locked }, BAG);
            return item.locked ? "Đã mở khóa." : "Đã khóa, không phân giải nhầm được.";
          })
        }
      >
        {item.locked ? "Mở khóa" : "Khóa"}
      </Button>
      {mine ? (
        <Button
          className="min-h-14 px-1!"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await act(`/characters/${characterId}/unequip`, { slot: item.slot }, BAG);
              return "Đã tháo.";
            })
          }
        >
          Tháo
        </Button>
      ) : (
        <Button
          className="min-h-14 whitespace-nowrap px-1! text-lg"
          disabled={busy || item.locked || item.equippedBy !== null}
          sub={item.locked ? "đang khóa" : undefined}
          onClick={() => setConfirmSalvage(true)}
        >
          Phân giải
        </Button>
      )}
      {mine ? (
        spares > 0 ? (
          <Button
            variant="primary"
            className="min-h-14 px-1!"
            disabled={busy}
            sub={`${spares} món trong túi`}
            onClick={onSwap}
          >
            Đổi món
          </Button>
        ) : null
      ) : (
        <Button
          variant={gain > 0 ? "primary" : "secondary"}
          className="min-h-14 px-1! text-2xl"
          disabled={busy || otherWearer !== null}
          sub={
            otherWearer ? (
              `${otherWearer} đang mặc`
            ) : gain > 0 ? (
              `mạnh hơn ${gain.toLocaleString("vi-VN")}`
            ) : gain < 0 ? (
              <span className="text-[#ff8f85]">yếu hơn {(-gain).toLocaleString("vi-VN")}</span>
            ) : (
              "lực chiến như cũ"
            )
          }
          onClick={() =>
            run(async () => {
              await act(`/characters/${characterId}/equip`, { itemId: item.id }, BAG);
              return "Đã mặc.";
            })
          }
        >
          {gain < 0 && !otherWearer ? "Vẫn mặc" : "Mặc"}
        </Button>
      )}
    </div>
  );
  const enhanceFooter = maxed ? (
    <Button className="min-h-14" disabled>
      Đã cường hóa tối đa
    </Button>
  ) : (
    <div
      className={`grid gap-2 ${toSafe.steps > 1 && !item.locked ? "grid-cols-[1fr_1.2fr]" : ""}`}
    >
      {toSafe.steps > 1 && !item.locked ? (
        <Button
          className="min-h-14 px-1!"
          disabled={busy}
          sub={<Price cost={toSafe.cost} />}
          onClick={() =>
            run(async () => {
              let level = item.enhanceLevel;
              for (let i = 0; i < toSafe.steps; i++) level = (await enhance()).item.enhanceLevel;
              return `Đã cường hóa lên +${level}.`;
            })
          }
        >
          Tới +{item.enhanceLevel + toSafe.steps}
        </Button>
      ) : null}
      <Button
        variant="gold"
        className="min-h-14 px-1! text-2xl"
        disabled={busy || item.locked || !canPay}
        sub={
          item.locked ? (
            "đồ đang khóa, mở khóa trước"
          ) : (
            <Price
              cost={{ "linh-thach": cost.linhThach, "tinh-thiet": cost.tinhThiet }}
              have={wallet}
            />
          )
        }
        onClick={() =>
          run(async () => {
            const r = await enhance();
            return r.success
              ? `Cường hóa thành công: +${r.item.enhanceLevel}`
              : "Cường hóa thất bại, chỉ mất nguyên liệu.";
          })
        }
      >
        Cường hóa
      </Button>
    </div>
  );

  return (
    <Modal
      open
      title={`${t?.name ?? item.templateId}${item.enhanceLevel ? ` +${item.enhanceLevel}` : ""}`}
      onClose={onClose}
      footer={
        <>
          {msg ? (
            <p role="status" className="m-0 text-center text-lg leading-tight text-gold">
              {msg}
            </p>
          ) : null}
          {tab === "cuong-hoa" ? enhanceFooter : compareFooter}
        </>
      }
    >
      <div className="flex flex-col gap-2.5 text-lg">
        <TabRow
          label="Mục"
          tabs={[
            { id: "so-sanh", name: mine ? "Chi tiết" : "So sánh" },
            { id: "cuong-hoa", name: "Cường hóa" },
          ]}
          value={tab}
          onChange={(x) => {
            setTab(x);
            setMsg(null);
          }}
        />
        {tab === "cuong-hoa" ? (
          <EnhanceView item={item} />
        ) : (
          <>
            {mine ? (
              <ItemHead item={item} label={`${who} đang mặc`} wide />
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  {current ? (
                    <ItemHead item={current} label="Đang mặc" />
                  ) : (
                    <div className="px-frame grid place-items-center gap-1.5 bg-panel-2 p-2 text-center text-base text-muted">
                      Đang mặc
                      <span className="w-14">
                        <SlotFace slot={item.slot} item={undefined} />
                      </span>
                      {slotName(item.slot)} trống
                    </div>
                  )}
                  <ItemHead item={item} label="Món này" />
                </div>
                <div className="px-inset flex items-baseline justify-between gap-2 px-2.5 py-2 leading-none">
                  <span>Lực chiến nếu mặc</span>
                  <span
                    className={`text-2xl leading-none ${gain > 0 ? "text-jade" : gain < 0 ? "text-[#ff8f85]" : ""}`}
                  >
                    {now.power.toLocaleString("vi-VN")} {gain < 0 ? "▼" : "▲"}{" "}
                    {next.power.toLocaleString("vi-VN")}
                  </span>
                </div>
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
                <div>
                  {shown.map((s) => {
                    const up = next.values[s] > now.values[s];
                    return (
                      <p
                        key={s}
                        className="m-0 grid grid-cols-[1fr_80px_22px_80px] items-center leading-[27px]"
                      >
                        <span className="flex items-center gap-1.5 text-muted">
                          <SmallIcon icon={SHEET_STAT_INFO[s].icon} />
                          {SHEET_STAT_INFO[s].name}
                        </span>
                        <span className="text-right">{fmtSheet(s, now.values[s])}</span>
                        <span
                          className={`text-center text-base ${up ? "text-jade" : "text-[#ff8f85]"}`}
                        >
                          {up ? "▲" : "▼"}
                        </span>
                        <span className={`text-right ${up ? "text-jade" : "text-[#ff8f85]"}`}>
                          {fmtSheet(s, next.values[s])}
                        </span>
                      </p>
                    );
                  })}
                  {changed.length > 5 ? (
                    <button
                      type="button"
                      aria-expanded={all}
                      onClick={() => setAll(!all)}
                      className="min-h-11 border-0 bg-transparent p-0 text-lg text-gold"
                    >
                      {all ? "Thu gọn" : `${changed.length - 5} dòng khác thay đổi ít hơn ›`}
                    </button>
                  ) : null}
                </div>
              </>
            )}
            <ItemLines item={item} characterId={characterId} worn={worn} mine={mine} who={who} />
          </>
        )}
      </div>
      <Confirm
        open={confirmSalvage}
        title="Phân giải món này?"
        yes="Phân giải"
        busy={busy}
        onNo={() => setConfirmSalvage(false)}
        onYes={() =>
          run(async () => {
            await act<SalvageResult>("/items/salvage", { ids: [item.id] }, BAG);
            onClose();
            return null;
          })
        }
      >
        <p className="m-0">
          Mất <span style={{ color: quality(item.quality)?.color }}>{t?.name}</span>, nhận về{" "}
          {salvageYield(item.quality, item.enhanceLevel)} tinh thiết. Không lấy lại được.
        </p>
      </Confirm>
    </Modal>
  );
}

/** Món đồ trong bảng so sánh: hình, tên, phẩm, dòng chính. */
function ItemHead({
  item,
  label,
  wide = false,
}: {
  item: ItemView;
  label: string;
  wide?: boolean;
}) {
  const qq = quality(item.quality);
  const mult = 1 + ENHANCE_MAIN_PER_LEVEL * item.enhanceLevel;
  return (
    <div
      className={`px-frame relative flex min-w-0 gap-2 p-2 leading-tight ${
        wide ? "items-center" : "flex-col items-center text-center"
      }`}
      style={{
        ["--px-c" as string]: qq?.color,
        backgroundColor: `color-mix(in srgb, ${qq?.color} 14%, var(--color-panel-2))`,
      }}
    >
      {wide ? null : <span className="text-base leading-none text-muted">{label}</span>}
      <span className="relative grid shrink-0 place-items-center">
        <ItemIcon item={item.templateId} zoom={2} />
        <Shine quality={item.quality} seed={String(item.id)} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-xl leading-tight" style={{ color: qq?.color }}>
          {template(item.templateId)?.name}
          {item.enhanceLevel > 0 ? ` +${item.enhanceLevel}` : ""}
        </span>
        <span className="text-base leading-tight text-muted">
          {qq?.name} · cấp {item.itemLevel}
          {wide ? ` · ${label}` : ""}
        </span>
        {item.main.map((m) => (
          <span key={m.stat} className="text-lg leading-tight">
            {fmtStat(m.stat, m.value * mult)}
          </span>
        ))}
      </span>
    </div>
  );
}

/** Dòng phụ, thần thông, thiên phú, hệ và bộ của món. */
function ItemLines({
  item,
  characterId,
  worn,
  mine,
  who,
}: {
  item: ItemView;
  characterId: string;
  worn: readonly ItemView[];
  mine: boolean;
  who: string;
}) {
  const t = template(item.templateId);
  const talent = GAME_DATA.godTalents.find((x) => x.id === item.talent);
  const set = setOf(item.templateId, GAME_DATA);
  const setCount = wornSets(worn, GAME_DATA).find((x) => x.set === set)?.count ?? 0;
  if (item.affixes.length === 0 && !talent && !item.element && !set && !t?.skill) return null;
  return (
    <>
      <Section title="Dòng của món này" />
      {t?.skill ? (
        <p className="m-0 text-jade">
          Thần thông: {GAME_DATA.activeSkills.find((s) => s.id === t.skill)?.name}
        </p>
      ) : null}
      {item.affixes.length > 0 ? (
        <div className="flex flex-col leading-tight text-[#93c5fd]">
          {item.affixes.map((a) => (
            <span key={a.id}>
              {AFFIXES.find((x) => x.id === a.id)?.name}: {fmtStat(a.stat, a.value)}
            </span>
          ))}
        </div>
      ) : null}
      {talent ? (
        <p className="m-0 leading-tight text-gold">
          {talent.name}: {talent.desc}
        </p>
      ) : null}
      {item.element ? (
        <p className="m-0 leading-tight">
          Hệ <ElementTag id={item.element} />:{" "}
          {item.element === elementOf(characterId) ? (
            <span className="text-jade">
              cùng hệ {who}, Công +{GEAR_ELEMENT.atkPct}% (tính tối đa {GEAR_ELEMENT.maxPieces} món)
            </span>
          ) : (
            <span className="text-muted">khác hệ {who}, không cộng gì</span>
          )}
        </p>
      ) : null}
      {set ? (
        <section aria-label={`Bộ ${set.name}`} className="px-inset flex flex-col gap-1 p-2">
          <h3 className="m-0 text-xl font-normal leading-none" style={{ color: setColor(set.id) }}>
            Bộ {set.name}{" "}
            <span className="text-base text-muted">
              {mine ? "" : `${who} `}đang mặc {setCount}/4
            </span>
          </h3>
          <SetSteps set={set} count={setCount} />
        </section>
      ) : null}
    </>
  );
}

/** Số lần cường hóa chắc chắn thành công còn trả nổi, và tổng giá. */
export function safeSteps(
  item: Pick<ItemView, "enhanceLevel" | "quality">,
  wallet: Readonly<Record<string, number>>,
): { steps: number; cost: Record<string, number> } {
  let steps = 0;
  const cost = { "linh-thach": 0, "tinh-thiet": 0 };
  for (
    let level = item.enhanceLevel;
    level < MAX_ENHANCE && enhanceFailChance(level) === 0;
    level++
  ) {
    const c = enhanceCost(level, item.quality);
    if (
      cost["linh-thach"] + c.linhThach > (wallet["linh-thach"] ?? 0) ||
      cost["tinh-thiet"] + c.tinhThiet > (wallet["tinh-thiet"] ?? 0)
    )
      break;
    cost["linh-thach"] += c.linhThach;
    cost["tinh-thiet"] += c.tinhThiet;
    steps++;
  }
  return { steps, cost };
}

function EnhanceView({ item }: { item: ItemView }) {
  const level = item.enhanceLevel;
  const maxed = level >= MAX_ENHANCE;
  const fail = maxed ? 0 : enhanceFailChance(level);
  const at = (l: number) => 1 + ENHANCE_MAIN_PER_LEVEL * l;
  const safe = Array.from({ length: MAX_ENHANCE }, (_, l) => enhanceFailChance(l) === 0);
  const safeTop = safe.filter(Boolean).length;
  return (
    <>
      <div className="flex items-center gap-3">
        <span className="w-20 shrink-0">
          <ItemFace item={item} large />
        </span>
        <p className="m-0 flex flex-1 items-center justify-center gap-4 text-[40px] leading-none">
          +{level}
          {maxed ? null : (
            <>
              <span className="text-3xl text-muted">→</span>
              <span className="text-gold">+{level + 1}</span>
            </>
          )}
        </p>
      </div>
      <div className="px-inset px-2.5 py-2">
        {item.main.map((m) => (
          <Kv key={m.stat} name={GEAR_STAT_INFO[m.stat].name}>
            {fmtStat(m.stat, m.value * at(level)).slice(GEAR_STAT_INFO[m.stat].name.length)}
            {maxed ? null : (
              <span className="text-jade">
                {" "}
                →{" "}
                {fmtStat(m.stat, m.value * at(level + 1)).slice(GEAR_STAT_INFO[m.stat].name.length)}
              </span>
            )}
          </Kv>
        ))}
        {maxed ? null : (
          <Kv name="Thành công">
            <span className={fail > 0 ? "text-gold" : "text-jade"}>
              {Math.round((1 - fail) * 100)}%
            </span>
          </Kv>
        )}
        <Kv name={`Từ +${safeTop + 1}`}>có thể trượt, chỉ mất nguyên liệu</Kv>
      </div>
      <div role="img" aria-label={`Đang ở +${level} trên ${MAX_ENHANCE}`} className="flex gap-0.5">
        {safe.map((ok, l) => (
          <span
            key={l}
            className="h-3 flex-1"
            style={{
              background: l < level ? "var(--color-gold)" : ok ? "#1d4a3c" : "#4a2a26",
              boxShadow: `inset 0 0 0 1px ${l < level ? "#fbe3a4" : ok ? "#2f7a61" : "#8a4136"}`,
            }}
          />
        ))}
      </div>
      <p className="m-0 flex justify-between text-base leading-none">
        <span className="text-jade">an toàn tới +{safeTop}</span>
        <span className="text-[#ff8f85]">có thể trượt</span>
      </p>
    </>
  );
}

/** Phân giải cả loạt: thấy đúng những món sắp mất, chạm một món để giữ lại. */
function BulkSalvage({ items, onClose }: { items: readonly ItemView[]; onClose: () => void }) {
  const { act } = useGame();
  const [below, setBelow] = useState<QualityId>("linh");
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const tier = quality(below)?.tier ?? 0;
  const list = items.filter(
    (i) => (quality(i.quality)?.tier ?? 0) < tier && !i.locked && !i.equippedBy,
  );
  const targets = list.filter((i) => !kept.has(i.id)).slice(0, 500);
  const special = targets.filter((i) => i.element || setOf(i.templateId, GAME_DATA)).length;
  const gain = targets.reduce((s, i) => s + salvageYield(i.quality, i.enhanceLevel), 0);
  return (
    <Modal
      open
      title="Phân giải"
      onClose={onClose}
      footer={
        <Button
          variant="gold"
          className="min-h-14 text-2xl"
          disabled={busy || targets.length === 0}
          sub={targets.length > 0 ? `nhận ${gain.toLocaleString("vi-VN")} tinh thiết` : undefined}
          onClick={() => {
            setBusy(true);
            act<SalvageResult>("/items/salvage", { ids: targets.map((i) => i.id) }, BAG)
              .then((r) => {
                setMsg(`Đã phân giải ${r.salvaged} món, nhận ${r.tinhThiet} tinh thiết.`);
              })
              .catch((e: unknown) => setMsg(errText(e)))
              .finally(() => setBusy(false));
          }}
        >
          {targets.length > 0 ? `Phân giải ${targets.length} món` : "Không có món nào"}
        </Button>
      }
    >
      <div className="flex flex-col gap-2.5 text-lg">
        <span>Chọn mọi món dưới phẩm</span>
        <div
          role="group"
          aria-label="Phân giải mọi món dưới phẩm"
          className="grid grid-cols-6 gap-1.5"
        >
          {QUALITIES.slice(1).map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={below === x.id}
              aria-label={x.name}
              onClick={() => {
                setBelow(x.id);
                setMsg(null);
              }}
              className={`px-frame min-h-11 text-lg leading-none ${below === x.id ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel"}`}
              style={{ color: x.color }}
            >
              {x.name.split(" ")[0]}
            </button>
          ))}
        </div>
        {msg ? (
          <p role="status" className="m-0 text-gold">
            {msg}
          </p>
        ) : null}
        {list.length > 0 ? (
          <div className="grid max-h-[40dvh] grid-cols-6 gap-1.5 overflow-y-auto pr-1">
            {list.map((i) => {
              const keep = kept.has(i.id);
              return (
                <button
                  key={i.id}
                  type="button"
                  aria-pressed={!keep}
                  aria-label={`${template(i.templateId)?.name} ${quality(i.quality)?.name}, ${keep ? "giữ lại" : "sẽ phân giải"}`}
                  onClick={() => {
                    const n = new Set(kept);
                    if (!n.delete(i.id)) n.add(i.id);
                    setKept(n);
                  }}
                  className="relative"
                >
                  <span className={keep ? "block opacity-35" : "block"}>
                    <ItemFace item={i} />
                  </span>
                  {keep ? (
                    <span className="absolute inset-0 grid place-items-center text-base text-jade [text-shadow:1px_1px_#000]">
                      giữ
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}
        <p className="m-0 text-base leading-tight text-muted">
          Chạm một món để giữ lại. Đồ khóa và đồ đang mặc luôn được bỏ qua.
        </p>
        {special > 0 ? (
          <p className="m-0 text-base leading-tight text-gold">
            Trong đó có {special} món thuộc bộ hoặc có hệ.
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
