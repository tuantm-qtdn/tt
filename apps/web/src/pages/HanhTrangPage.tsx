import {
  AFFIXES,
  bestUpgrades,
  characterSheet,
  ENHANCE_MAIN_PER_LEVEL,
  type EnhanceResult,
  enhanceCost,
  enhanceFailChance,
  GAME_DATA,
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
  type SalvageResult,
  SHEET_STATS,
} from "@tt/shared";
import { type ReactNode, useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { api } from "../api/client.ts";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { useInventory } from "../api/inventory.ts";
import { selectCharacter, useSelectedCharacter } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { ItemCell } from "../components/ui/ItemCell.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { Segmented } from "../components/ui/Segmented.tsx";
import { ItemIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import { Shine } from "../components/ui/Shine.tsx";
import { DanDuocList } from "./DanDuocList.tsx";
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

type SortKey = "quality" | "power" | "level";

/** Màn Hành trang (mục 2.7): túi đồ lọc theo nhóm và phẩm, xem trước chỉ số khi mặc. */
export function HanhTrangPage() {
  const player = usePlayer();
  const { refresh } = useGame();
  const { items, error, load } = useInventory();
  const characterId = useSelectedCharacter(player);
  const [params, setParams] = useSearchParams();
  const slot = GEAR_SLOTS.find((s) => s.id === params.get("slot"))?.id ?? "";
  const setSlot = (s: GearSlot | "") => setParams(s ? { slot: s } : {}, { replace: true });
  const [q, setQ] = useState<QualityId | "">("");
  const [sort, setSort] = useState<SortKey>("quality");
  const [openId, setOpenId] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [view, setView] = useState<"gear" | "pills" | "herbs">("gear");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  /** Sau mỗi lệnh: tải lại túi đồ và tài nguyên. */
  const after = useCallback(async () => {
    await Promise.all([load(), refresh()]);
  }, [load, refresh]);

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

  if (!player) return null;
  const tier = (i: ItemView) => quality(i.quality)?.tier ?? 0;
  const power = (i: ItemView) => powers?.of.get(i.id) ?? 0;
  const bag = (items ?? [])
    .filter((i) => (!slot || i.slot === slot) && (!q || i.quality === q))
    .sort(
      (a, b) =>
        (sort === "power" ? power(b) - power(a) : 0) ||
        (sort === "level" ? b.itemLevel - a.itemLevel : 0) ||
        tier(b) - tier(a) ||
        b.itemLevel - a.itemLevel,
    );
  const open = items?.find((i) => i.id === openId) ?? null;

  const equipBest = () => {
    const picks = bestUpgrades(player, characterId, items ?? [], GAME_DATA);
    if (picks.length === 0) {
      setMsg("Đang mặc bộ tốt nhất rồi.");
      return;
    }
    setBusy(true);
    setMsg(null);
    (async () => {
      try {
        for (const i of picks)
          await api("POST", `/characters/${characterId}/equip`, { itemId: i.id });
        setMsg(`Đã mặc ${picks.length} món tốt hơn.`);
      } catch (e) {
        setMsg(errText(e));
      }
      // Lỗi giữa chừng thì vài món đã mặc: vẫn tải lại.
      await after();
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
        ]}
        value={view}
        onChange={setView}
      />

      {view !== "gear" ? (
        <DanDuocList show={view} />
      ) : (
        <>
          <div role="group" aria-label="Lọc theo nhóm" className="grid grid-cols-6 gap-1.5">
            <SlotButton label="Mọi nhóm" active={!slot} onClick={() => setSlot("")}>
              Tất
            </SlotButton>
            {GEAR_SLOTS.map((s) => (
              <SlotButton
                key={s.id}
                label={s.name}
                active={slot === s.id}
                onClick={() => setSlot(s.id)}
              >
                <ItemIcon item={GAME_DATA.gearTemplates.find((t) => t.slot === s.id)?.id ?? ""} />
              </SlotButton>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <Select label="Tu sĩ" value={characterId} onChange={selectCharacter}>
              {player.characters
                .filter((c) => c.unlocked)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {GAME_DATA.characters.find((d) => d.id === c.id)?.name ?? c.id}
                  </option>
                ))}
            </Select>
            <Select label="Lọc theo phẩm" value={q} onChange={(v) => setQ(v as QualityId | "")}>
              <option value="">Mọi phẩm</option>
              {QUALITIES.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </Select>
            <Select label="Xếp theo" value={sort} onChange={(v) => setSort(v as SortKey)}>
              <option value="quality">Phẩm cao</option>
              <option value="power">Lực chiến</option>
              <option value="level">Cấp đồ</option>
            </Select>
          </div>

          <div className="grid grid-cols-[3fr_2fr] gap-2">
            <Button variant="primary" disabled={busy || !items?.length} onClick={equipBest}>
              Mặc đồ tốt nhất
            </Button>
            <Button onClick={() => setBulkOpen(true)}>Phân giải</Button>
          </div>
          {msg ? (
            <p role="status" className="m-0 text-lg text-gold">
              {msg}
            </p>
          ) : null}
          {error ? <Card className="text-lg text-[#f87171]">{error}</Card> : null}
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
                  showWorn
                  large
                  better={!it.equippedBy && power(it) > (powers?.now ?? Infinity)}
                  onClick={() => setOpenId(it.id)}
                />
              ))}
            </section>
          )}
        </>
      )}

      {open ? (
        <ItemDetail
          key={open.id}
          item={open}
          player={player}
          characterId={characterId}
          worn={worn}
          onClose={() => setOpenId(null)}
          onChanged={after}
        />
      ) : null}
      <BulkSalvage
        open={bulkOpen}
        items={items ?? []}
        onClose={() => setBulkOpen(false)}
        onDone={after}
      />
    </div>
  );
}

function SlotButton(props: {
  label: string;
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={props.label}
      aria-pressed={props.active}
      onClick={props.onClick}
      className={`px-frame grid h-11 place-items-center text-xl ${
        props.active ? "bg-on text-gold [--px-c:var(--color-gold)]" : "bg-panel"
      }`}
    >
      {props.children}
    </button>
  );
}

function Select(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: ReactNode;
}) {
  return (
    <select
      aria-label={props.label}
      value={props.value}
      onChange={(e) => props.onChange(e.target.value)}
      className="px-frame min-h-11 min-w-0 bg-panel px-1.5 text-lg text-text"
    >
      {props.children}
    </select>
  );
}

function ItemDetail({
  item,
  player,
  characterId,
  worn,
  onClose,
  onChanged,
}: {
  item: ItemView;
  player: Player;
  characterId: string;
  worn: readonly ItemView[];
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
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
  const cost = enhanceCost(item.enhanceLevel, item.quality);
  const fail = enhanceFailChance(item.enhanceLevel);
  const canPay =
    (wallet["tinh-thiet"] ?? 0) >= cost.tinhThiet && (wallet["linh-thach"] ?? 0) >= cost.linhThach;
  const maxed = item.enhanceLevel >= MAX_ENHANCE;
  const mult = 1 + ENHANCE_MAIN_PER_LEVEL * item.enhanceLevel;

  // Chỉ số cả người trước và sau: mặc món này, hoặc tháo nếu đang mặc.
  const now = characterSheet(player, characterId, worn, GAME_DATA);
  const next = characterSheet(
    player,
    characterId,
    mine ? worn.filter((g) => g.id !== item.id) : gearWith(worn, item),
    GAME_DATA,
  );
  const changed = SHEET_STATS.filter((s) => now.values[s] !== next.values[s]);

  const run = (fn: () => Promise<string | null>) => {
    setBusy(true);
    setMsg(null);
    setConfirmSalvage(false);
    fn()
      .then(async (m) => {
        await onChanged();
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

        <section className="px-inset p-2">
          <h3 className="m-0 flex justify-between text-xl font-normal text-gold">
            <span>{mine ? "Lực chiến nếu tháo" : `Lực chiến ${who} nếu mặc`}</span>
            <span>
              {now.power.toLocaleString("vi-VN")} → {next.power.toLocaleString("vi-VN")}
            </span>
          </h3>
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

        {otherWearer ? <p className="m-0 text-muted">{otherWearer} đang mặc món này.</p> : null}
        {msg ? (
          <p role="status" className="m-0 text-gold">
            {msg}
          </p>
        ) : null}

        <Button
          variant={mine ? "secondary" : "primary"}
          className="min-h-13 text-2xl"
          disabled={busy || otherWearer !== null}
          onClick={() =>
            run(async () => {
              if (mine) {
                await api("POST", `/characters/${characterId}/unequip`, { slot: item.slot });
                return "Đã tháo.";
              }
              await api("POST", `/characters/${characterId}/equip`, { itemId: item.id });
              return "Đã mặc.";
            })
          }
        >
          {mine ? "Tháo" : `Mặc cho ${who}`}
        </Button>
        <div className="grid grid-cols-3 gap-2">
          <Button
            variant="gold"
            className="whitespace-nowrap px-0 text-lg"
            disabled={busy || item.locked || maxed || !canPay}
            onClick={() =>
              run(async () => {
                const r = await api<EnhanceResult>("POST", `/items/${item.id}/enhance`);
                return r.success
                  ? `Cường hóa thành công: +${r.item.enhanceLevel}`
                  : "Cường hóa thất bại, mất nguyên liệu.";
              })
            }
          >
            Cường hóa
          </Button>
          <Button
            className="whitespace-nowrap px-0 text-lg"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api("POST", `/items/${item.id}/lock`, { locked: !item.locked });
                return item.locked ? "Đã mở khóa." : "Đã khóa.";
              })
            }
          >
            {item.locked ? "Mở khóa" : "Khóa"}
          </Button>
          <Button
            className="whitespace-nowrap px-0 text-lg"
            variant={confirmSalvage ? "danger" : "secondary"}
            disabled={busy || item.locked || item.equippedBy !== null}
            onClick={() => {
              if (!confirmSalvage) {
                setConfirmSalvage(true);
                return;
              }
              run(async () => {
                await api<SalvageResult>("POST", "/items/salvage", { ids: [item.id] });
                onClose();
                return null;
              });
            }}
          >
            {confirmSalvage ? "Chắc chắn?" : "Phân giải"}
          </Button>
        </div>
        <p className="m-0 text-base text-muted">
          {maxed
            ? "Đã cường hóa tối đa."
            : `Cường hóa +${item.enhanceLevel + 1}: ${cost.tinhThiet} tinh thiết, ${cost.linhThach} linh thạch${fail > 0 ? `, ${Math.round(fail * 100)}% thất bại` : ""}.`}{" "}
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
  onDone,
}: {
  open: boolean;
  items: ItemView[];
  onClose: () => void;
  onDone: () => Promise<void>;
}) {
  const [below, setBelow] = useState<QualityId>("linh");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const tier = quality(below)?.tier ?? 0;
  const targets = items.filter(
    (i) => (quality(i.quality)?.tier ?? 0) < tier && !i.locked && !i.equippedBy,
  );
  const gain = targets.reduce((s, i) => s + salvageYield(i.quality, i.enhanceLevel), 0);
  return (
    <Modal open={open} title="Phân giải hàng loạt" onClose={onClose}>
      <div className="flex flex-col gap-2 text-lg">
        <label className="flex flex-col gap-1">
          Mọi món dưới phẩm
          <select
            value={below}
            onChange={(e) => setBelow(e.target.value as QualityId)}
            className="px-frame min-h-11 bg-panel-2 px-2 text-text"
          >
            {QUALITIES.slice(1).map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <p className="m-0 text-muted">
          {targets.length} món (bỏ qua đồ khóa và đồ đang mặc), nhận {gain} tinh thiết.
        </p>
        {msg ? <p className="m-0 text-gold">{msg}</p> : null}
        <Button
          variant="gold"
          disabled={busy || targets.length === 0}
          onClick={() => {
            setBusy(true);
            api<SalvageResult>("POST", "/items/salvage", { belowQuality: below })
              .then(async (r) => {
                await onDone();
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
