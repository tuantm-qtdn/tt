import { GAME_DATA, metaBlocker, metaCost, metaSpent, type MetaNode } from "@tt/shared";
import { useState } from "react";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { LINH_MACH_MAP } from "../components/mach/linh-mach-map.ts";
import { type MachNode, nodeState } from "../components/mach/mach-map.ts";
import { MachLegend, MachView } from "../components/mach/MachView.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { PageHeader } from "../components/ui/PageHeader.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { SmallIcon } from "../components/ui/SheetIcon.tsx";
import { metaEffectText, metaGlyph, metaIcon } from "./meta-text.ts";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const vnd = (n: number) => n.toLocaleString("vi-VN");

const byId = new Map(GAME_DATA.metaNodes.map((m) => [m.id, m]));
const ROOT = GAME_DATA.metaNodes.find((m) => m.requires.length === 0)?.id ?? "";
const TOTAL = GAME_DATA.metaNodes.reduce((sum, m) => sum + m.maxLevel, 0);
const names = (ids: readonly string[]) => ids.map((id) => byId.get(id)?.name ?? id).join(", ");

/** Lý do chưa mua được nút; rỗng là mua được (chưa xét linh thạch). */
function lockText(m: MetaNode, owned: Player["meta"]): string {
  const block = metaBlocker(m, owned, GAME_DATA);
  if (block === "EXCLUSIVE") return "Đã chọn Đạo Quả khác. Tẩy tủy để chọn lại.";
  if (block !== "LOCKED") return "";
  const missing = m.requires.filter((r) => !owned.some((o) => o.nodeId === r));
  const need = `${m.requires.length > 1 ? "Cần đủ, còn thiếu" : "Cần mở trước"}: ${names(missing)}`;
  return m.anyOf ? `${need}. Hoặc đi tắt từ ${names(m.anyOf)}.` : need;
}

/** Màn Linh mạch (mục 1.8b, T27): sơ đồ dùng chung cho mọi tu sĩ, mua bằng linh thạch. */
export function LinhMachPage() {
  const player = usePlayer();
  const { act } = useGame();
  const [sel, setSel] = useState(ROOT);
  const [group, setGroup] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!player) return null;

  const stones = player.currencies["linh-thach"] ?? 0;
  const level = (id: string) => player.meta.find((m) => m.nodeId === id)?.level ?? 0;
  const nodes: MachNode[] = GAME_DATA.metaNodes.map((m) => {
    const lv = level(m.id);
    const block = metaBlocker(m, player.meta, GAME_DATA);
    return {
      id: m.id,
      requires: m.requires,
      anyOf: m.anyOf,
      label: m.name,
      badge: `${lv}/${m.maxLevel}`,
      progress: lv / m.maxLevel,
      state: nodeState(block === "MAX", block === null, stones >= metaCost(m, lv)),
    };
  });
  const node = byId.get(sel);

  /** Gửi một lệnh, báo kết quả ở thẻ nút. */
  const send = (run: () => Promise<string>) => {
    setBusy(true);
    setMsg(null);
    run()
      .then(setMsg)
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };
  const buy = (m: MetaNode) =>
    send(async () => {
      const r = await act<{ level: number; cost: number }>("/meta/upgrade", { nodeId: m.id });
      return `Đã lên cấp ${r.level}, trừ ${vnd(r.cost)} linh thạch.`;
    });
  const reset = () => {
    setAsking(false);
    send(async () => {
      const r = await act<{ refunded: number }>("/meta/reset");
      return `Đã tẩy tủy, hoàn ${vnd(r.refunded)} linh thạch.`;
    });
  };

  const bought = player.meta.reduce((sum, m) => sum + m.level, 0);

  return (
    <div className="flex h-full min-h-[480px] flex-col gap-2 p-3 pb-0">
      <PageHeader title="Linh mạch">
        <div className="flex w-16 shrink-0 flex-col gap-1 text-center text-lg leading-none text-muted">
          {bought}/{TOTAL}
          <ProgressBar value={bought / TOTAL} label="Linh mạch đã khai" color="var(--color-qi)" />
        </div>
        <Button
          className="px-2! text-lg!"
          disabled={busy || bought === 0}
          onClick={() => setAsking(true)}
        >
          Tẩy tủy
        </Button>
      </PageHeader>
      {asking ? (
        <Card className="flex flex-col gap-2 text-lg">
          <p className="m-0">
            Trả mọi nút về cấp 0 và nhận lại {vnd(metaSpent(player.meta, GAME_DATA))} linh thạch?
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => setAsking(false)}>Thôi</Button>
            <Button variant="danger" onClick={reset}>
              Tẩy tủy
            </Button>
          </div>
        </Card>
      ) : null}
      <div role="group" aria-label="Xem hình" className="flex gap-1.5">
        {[null, ...LINH_MACH_MAP.groups.keys()].map((i) => {
          const g = i === null ? undefined : LINH_MACH_MAP.groups[i];
          return (
            <button
              key={i}
              type="button"
              aria-pressed={group === i}
              onClick={() => setGroup(i)}
              className={`flex h-11 flex-auto flex-col items-center justify-center whitespace-nowrap px-0.5 text-[17px] leading-none ${
                group === i ? "bg-on text-gold" : "bg-panel text-text"
              }`}
              style={{ boxShadow: `inset 0 -3px ${g?.color ?? "var(--color-line)"}` }}
            >
              {g?.name ?? "Tất cả"}
              {g ? <span className="text-muted">{g.sub}</span> : null}
            </button>
          );
        })}
      </div>
      <MachView
        map={LINH_MACH_MAP}
        nodes={nodes}
        group={group}
        rootId={ROOT}
        selectedId={sel}
        onSelect={(id) => {
          setSel(id);
          setMsg(null);
        }}
        renderIcon={(n, size) => {
          const m = byId.get(n.id);
          if (!m) return null;
          const icon = metaIcon(m);
          return icon ? (
            <SmallIcon icon={icon} zoom={size > 60 ? 3 : 2} />
          ) : (
            <span className="text-2xl text-gold">{metaGlyph(m)}</span>
          );
        }}
      />
      <MachLegend shortcuts />
      {node ? (
        <NodeCard
          node={node}
          level={level(node.id)}
          stones={stones}
          busy={busy}
          locked={lockText(node, player.meta)}
          msg={msg}
          onBuy={() => buy(node)}
        />
      ) : null}
    </div>
  );
}

function NodeCard(props: {
  node: MetaNode;
  level: number;
  stones: number;
  busy: boolean;
  /** Lý do chưa mua được; rỗng là mua được. */
  locked: string;
  msg: string | null;
  onBuy: () => void;
}) {
  const { node, level } = props;
  const max = level >= node.maxLevel;
  const cost = metaCost(node, level);
  const now = metaEffectText(node.effect, level);
  return (
    <Card className="flex min-h-36 flex-col gap-1 text-lg">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-2xl text-gold">{node.name}</span>
        <span className="shrink-0 text-muted">
          Cấp {level}/{node.maxLevel}
        </span>
      </div>
      <p className="m-0">
        {now || <span className="text-muted">{node.desc}</span>}
        {max ? null : (
          <span className="text-jade"> → {metaEffectText(node.effect, level + 1)}</span>
        )}
      </p>
      <div className="mt-auto flex items-center gap-2">
        <p role="status" className="m-0 min-w-0 flex-1 text-base text-gold">
          {props.msg ??
            (props.locked || (max || props.stones >= cost ? "" : "Chưa đủ linh thạch."))}
        </p>
        <Button
          variant="primary"
          className="flex shrink-0 items-center justify-center gap-1.5 px-3!"
          disabled={props.busy || max || props.locked !== "" || props.stones < cost}
          onClick={props.onBuy}
        >
          {max ? (
            "Đã tối đa"
          ) : (
            <>
              {level > 0 ? "Nâng" : "Khai mở"} <SmallIcon icon="linh-thach" label="linh thạch" />
              {vnd(cost)}
            </>
          )}
        </Button>
      </div>
    </Card>
  );
}
