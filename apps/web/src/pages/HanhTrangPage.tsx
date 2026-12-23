import {
  AFFIXES,
  type EnhanceResult,
  enhanceCost,
  enhanceFailChance,
  GAME_DATA,
  GEAR_SLOTS,
  GEAR_STAT_INFO,
  type GearSlot,
  type GearStat,
  type ItemView,
  MAX_ENHANCE,
  QUALITIES,
  type QualityId,
  salvageYield,
  type SalvageResult,
} from "@tt/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api/client.ts";
import { useGame, usePlayer } from "../api/game.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { QualityBadge } from "../components/ui/QualityBadge.tsx";
import { ItemIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import { DanDuocList } from "./DanDuocList.tsx";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const quality = (id: string) => QUALITIES.find((q) => q.id === id);
const template = (id: string) => GAME_DATA.gearTemplates.find((t) => t.id === id);
const slotName = (s: string) => GEAR_SLOTS.find((x) => x.id === s)?.name ?? s;

export function fmtStat(stat: GearStat, value: number): string {
  const info = GEAR_STAT_INFO[stat];
  const v = Math.round(value * 10) / 10;
  return `${info.name} +${v.toLocaleString("vi-VN")}${info.pct ? "%" : ""}`;
}

/** Tổng chỉ số một món, cường hóa đã nhân vào chỉ số chính (giống computeStats). */
export function itemTotals(item: ItemView | undefined): Map<GearStat, number> {
  const out = new Map<GearStat, number>();
  if (!item) return out;
  const mult = 1 + 0.06 * item.enhanceLevel;
  for (const m of item.main) out.set(m.stat, (out.get(m.stat) ?? 0) + m.value * mult);
  for (const a of item.affixes) out.set(a.stat, (out.get(a.stat) ?? 0) + a.value);
  return out;
}

/** Màn Hành trang (mục 2.7): đồ đang mặc của từng tu sĩ, túi đồ lọc theo nhóm và phẩm. */
export function HanhTrangPage() {
  const player = usePlayer();
  const { refresh } = useGame();
  const unlocked = useMemo(() => player?.characters.filter((c) => c.unlocked) ?? [], [player]);
  const [characterId, setCharacterId] = useState(unlocked[0]?.id ?? "kiem-tu");
  const [items, setItems] = useState<ItemView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [slot, setSlot] = useState<GearSlot | "">("");
  const [q, setQ] = useState<QualityId | "">("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [view, setView] = useState<"gear" | "pills">("gear");

  const load = useCallback(async () => {
    try {
      setItems(await api<ItemView[]>("GET", "/inventory"));
      setError(null);
    } catch (e) {
      setError(errText(e));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  /** Sau mỗi lệnh: tải lại túi đồ và tài nguyên. */
  const after = useCallback(async () => {
    await Promise.all([load(), refresh()]);
  }, [load, refresh]);

  if (!player) return null;
  const worn = (items ?? []).filter((i) => i.equippedBy === characterId);
  const bag = (items ?? [])
    .filter((i) => (!slot || i.slot === slot) && (!q || i.quality === q))
    .sort(
      (a, b) =>
        (quality(b.quality)?.tier ?? 0) - (quality(a.quality)?.tier ?? 0) ||
        b.itemLevel - a.itemLevel,
    );
  const open = items?.find((i) => i.id === openId) ?? null;

  return (
    <div className="flex flex-col gap-3 p-4">
      <header className="flex items-baseline justify-between">
        <h1 className="m-0 text-3xl text-gold">Hành trang</h1>
        <span className="flex items-center gap-1 text-lg">
          <SmallIcon icon="tinh-thiet" />
          {(player.currencies["tinh-thiet"] ?? 0).toLocaleString("vi-VN")}
          <SmallIcon icon="linh-thach" />
          {(player.currencies["linh-thach"] ?? 0).toLocaleString("vi-VN")}
        </span>
      </header>

      <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Mục">
        {(
          [
            ["gear", "Trang bị"],
            ["pills", "Đan dược"],
          ] as const
        ).map(([id, name]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={view === id}
            onClick={() => setView(id)}
            className={`min-h-11 border-b-2 text-xl ${view === id ? "border-gold text-gold" : "border-transparent text-muted"}`}
          >
            {name}
          </button>
        ))}
      </div>

      {view === "pills" ? (
        <DanDuocList />
      ) : (
        <>
          <div className="flex gap-2" role="tablist" aria-label="Tu sĩ">
            {unlocked.map((c) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={c.id === characterId}
                onClick={() => setCharacterId(c.id)}
                className={`px-frame min-h-11 flex-1 text-xl ${
                  c.id === characterId
                    ? "bg-panel-2 text-gold [--px-c:var(--color-gold)]"
                    : "bg-panel text-muted"
                }`}
              >
                {GAME_DATA.characters.find((d) => d.id === c.id)?.name ?? c.id}
              </button>
            ))}
          </div>

          <section aria-label="Đang mặc" className="grid grid-cols-5 gap-2">
            {GEAR_SLOTS.map((s) => {
              const it = worn.find((i) => i.slot === s.id);
              return it ? (
                <ItemCell key={s.id} item={it} onClick={() => setOpenId(it.id)} />
              ) : (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSlot(s.id)}
                  className="px-frame grid aspect-square place-items-center bg-panel"
                  aria-label={`${s.name}: trống, lọc túi theo nhóm này`}
                >
                  <span style={{ filter: "brightness(0) invert(1)", opacity: 0.15 }}>
                    <ItemIcon
                      item={GAME_DATA.gearTemplates.find((t) => t.slot === s.id)?.id ?? ""}
                    />
                  </span>
                </button>
              );
            })}
          </section>

          <div className="flex gap-2">
            <select
              aria-label="Lọc theo nhóm"
              value={slot}
              onChange={(e) => setSlot(e.target.value as GearSlot | "")}
              className="px-frame min-h-11 flex-1 bg-panel px-2 text-lg text-text"
            >
              <option value="">Mọi nhóm</option>
              {GEAR_SLOTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Lọc theo phẩm"
              value={q}
              onChange={(e) => setQ(e.target.value as QualityId | "")}
              className="px-frame min-h-11 flex-1 bg-panel px-2 text-lg text-text"
            >
              <option value="">Mọi phẩm</option>
              {QUALITIES.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
            <Button onClick={() => setBulkOpen(true)} className="whitespace-nowrap px-3">
              Phân giải
            </Button>
          </div>

          {error ? <Card className="text-lg text-[#f87171]">{error}</Card> : null}
          {items === null ? (
            <p className="m-0 text-muted">Đang mở túi…</p>
          ) : bag.length === 0 ? (
            <p className="m-0 text-lg text-muted">
              {items.length === 0
                ? "Túi trống. Hạ tinh anh, boss hoặc mở rương để có đồ."
                : "Không có món nào khớp bộ lọc."}
            </p>
          ) : (
            <section aria-label="Túi đồ" className="grid grid-cols-5 gap-2">
              {bag.map((it) => (
                <ItemCell key={it.id} item={it} onClick={() => setOpenId(it.id)} />
              ))}
            </section>
          )}
        </>
      )}

      {open ? (
        <ItemDetail
          item={open}
          characterId={characterId}
          worn={worn.find((i) => i.slot === open.slot && i.id !== open.id)}
          wallet={player.currencies}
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

function ItemCell({ item, onClick }: { item: ItemView; onClick: () => void }) {
  const qq = quality(item.quality);
  const t = template(item.templateId);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${t?.name ?? item.templateId}, ${qq?.name}${item.enhanceLevel ? ` +${item.enhanceLevel}` : ""}`}
      className="px-frame relative grid aspect-square place-items-center bg-panel-2"
      style={{ ["--px-c" as string]: qq?.color }}
    >
      <ItemIcon item={item.templateId} />
      {item.enhanceLevel > 0 ? (
        <span className="absolute right-0.5 top-0 text-base leading-none text-gold">
          +{item.enhanceLevel}
        </span>
      ) : null}
      {item.locked ? (
        <span className="absolute bottom-0 left-0.5 text-base leading-none text-muted">khóa</span>
      ) : null}
      {item.equippedBy ? (
        <span className="absolute bottom-0 right-0.5 text-base leading-none text-jade">mặc</span>
      ) : null}
    </button>
  );
}

function ItemDetail({
  item,
  characterId,
  worn,
  wallet,
  onClose,
  onChanged,
}: {
  item: ItemView;
  characterId: string;
  worn: ItemView | undefined;
  wallet: Record<string, number>;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const t = template(item.templateId);
  const qq = quality(item.quality);
  const mine = item.equippedBy === characterId;
  const otherWearer =
    item.equippedBy && !mine
      ? GAME_DATA.characters.find((c) => c.id === item.equippedBy)?.name
      : null;
  const cost = enhanceCost(item.enhanceLevel, item.quality);
  const fail = enhanceFailChance(item.enhanceLevel);
  const canPay =
    (wallet["tinh-thiet"] ?? 0) >= cost.tinhThiet && (wallet["linh-thach"] ?? 0) >= cost.linhThach;
  const mult = 1 + 0.06 * item.enhanceLevel;

  const run = (fn: () => Promise<string | null>) => {
    setBusy(true);
    setMsg(null);
    fn()
      .then(async (m) => {
        await onChanged();
        setMsg(m);
      })
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };

  // So với món tu sĩ đang mặc cùng nhóm: chênh lệch từng chỉ số.
  const mineTotals = itemTotals(item);
  const wornTotals = itemTotals(worn);
  const diffStats = [...new Set([...mineTotals.keys(), ...wornTotals.keys()])];

  return (
    <Modal
      open
      title={`${t?.name ?? item.templateId}${item.enhanceLevel ? ` +${item.enhanceLevel}` : ""}`}
      onClose={onClose}
    >
      <div className="flex flex-col gap-2 text-lg">
        <div className="flex items-center gap-3">
          <span
            className="px-frame grid place-items-center bg-panel-2 p-1"
            style={{ ["--px-c" as string]: qq?.color }}
          >
            <ItemIcon item={item.templateId} zoom={2} />
          </span>
          <div>
            <QualityBadge quality={item.quality} />
            <div className="text-muted">
              {slotName(item.slot)} · cấp đồ {item.itemLevel}
            </div>
          </div>
        </div>
        {t?.skill ? (
          <p className="m-0 text-jade">
            Thần thông: {GAME_DATA.activeSkills.find((s) => s.id === t.skill)?.name}
          </p>
        ) : null}
        {item.main.map((m) => (
          <p key={m.stat} className="m-0">
            {fmtStat(m.stat, m.value * mult)}
          </p>
        ))}
        {item.affixes.map((a) => (
          <p key={a.id} className="m-0 text-[#93c5fd]">
            {AFFIXES.find((x) => x.id === a.id)?.name}: {fmtStat(a.stat, a.value)}
          </p>
        ))}
        {item.talent ? (
          <p className="m-0 text-gold">
            {GAME_DATA.godTalents.find((x) => x.id === item.talent)?.name}:{" "}
            {GAME_DATA.godTalents.find((x) => x.id === item.talent)?.desc}
          </p>
        ) : null}

        {!mine ? (
          <section className="px-frame bg-panel-2 p-2">
            <h3 className="m-0 text-lg text-muted">
              So với {worn ? (template(worn.templateId)?.name ?? "đồ đang mặc") : "ô trống"}
            </h3>
            {diffStats.map((s) => {
              const d = (mineTotals.get(s) ?? 0) - (wornTotals.get(s) ?? 0);
              if (Math.abs(d) < 0.05) return null;
              const info = GEAR_STAT_INFO[s];
              return (
                <p key={s} className={`m-0 ${d > 0 ? "text-jade" : "text-[#f87171]"}`}>
                  {info.name} {d > 0 ? "+" : "−"}
                  {(Math.round(Math.abs(d) * 10) / 10).toLocaleString("vi-VN")}
                  {info.pct ? "%" : ""}
                </p>
              );
            })}
          </section>
        ) : null}

        {otherWearer ? <p className="m-0 text-muted">{otherWearer} đang mặc món này.</p> : null}
        {msg ? <p className="m-0 text-gold">{msg}</p> : null}

        <div className="grid grid-cols-2 gap-2">
          {mine ? (
            <Button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api("POST", `/characters/${characterId}/unequip`, { slot: item.slot });
                  return "Đã tháo.";
                })
              }
            >
              Tháo
            </Button>
          ) : (
            <Button
              variant="primary"
              disabled={busy || otherWearer !== null}
              onClick={() =>
                run(async () => {
                  await api("POST", `/characters/${characterId}/equip`, { itemId: item.id });
                  return "Đã mặc.";
                })
              }
            >
              Mặc
            </Button>
          )}
          <Button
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
            variant="gold"
            disabled={busy || item.locked || item.enhanceLevel >= MAX_ENHANCE || !canPay}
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
            disabled={busy || item.locked || item.equippedBy !== null}
            onClick={() =>
              run(async () => {
                const r = await api<SalvageResult>("POST", "/items/salvage", { ids: [item.id] });
                onClose();
                return `Nhận ${r.tinhThiet} tinh thiết.`;
              })
            }
          >
            Phân giải
          </Button>
        </div>
        {item.enhanceLevel < MAX_ENHANCE ? (
          <p className="m-0 text-base text-muted">
            Cường hóa: {cost.tinhThiet} tinh thiết, {cost.linhThach} linh thạch
            {fail > 0 ? `, ${Math.round(fail * 100)}% thất bại` : ""}. Phân giải ra{" "}
            {salvageYield(item.quality, item.enhanceLevel)} tinh thiết.
          </p>
        ) : null}
        {item.locked ? (
          <p className="m-0 text-base text-muted">Đồ khóa không cường hóa, phân giải được.</p>
        ) : null}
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
