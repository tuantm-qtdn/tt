import { GAME_DATA, metaBlocker, metaCost, type MetaNode } from "@tt/shared";
import { useState } from "react";
import { Link } from "react-router";
import { api } from "../api/client.ts";
import { useGame, usePlayer } from "../api/game.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { SmallIcon } from "../components/ui/SheetIcon.tsx";
import { TreeView } from "../components/tree/TreeView.tsx";
import { nodeState, type TreeNode } from "../components/tree/tree-layout.ts";
import { metaEffectText, metaGlyph, metaIcon } from "./meta-text.ts";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const vnd = (n: number) => n.toLocaleString("vi-VN");

/** Màn Linh mạch (mục 1.8b, T27): cây dùng chung cho mọi tu sĩ, mua bằng linh thạch. */
export function LinhMachPage() {
  const player = usePlayer();
  const { refresh } = useGame();
  const [sel, setSel] = useState<string | null>(GAME_DATA.metaNodes[0]?.id ?? null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!player) return null;

  const stones = player.currencies["linh-thach"] ?? 0;
  const level = (id: string) => player.meta.find((m) => m.nodeId === id)?.level ?? 0;
  const byId = new Map(GAME_DATA.metaNodes.map((m) => [m.id, m]));
  const nodes: TreeNode[] = GAME_DATA.metaNodes.map((m) => {
    const lv = level(m.id);
    const block = metaBlocker(m, player.meta);
    const affordable = stones >= metaCost(m, lv);
    return {
      id: m.id,
      x: m.x,
      y: m.y,
      requires: m.requires,
      label: m.name,
      badge: `${lv}/${m.maxLevel}`,
      active: lv > 0,
      state:
        block === "MAX"
          ? "owned"
          : block === "LOCKED"
            ? "locked"
            : nodeState(false, true, affordable),
    };
  });
  const node: MetaNode | undefined = sel ? byId.get(sel) : undefined;

  const buy = (m: MetaNode) => {
    setBusy(true);
    setMsg(null);
    api<{ level: number; cost: number }>("POST", "/meta/upgrade", { nodeId: m.id })
      .then(async (r) => {
        await refresh();
        setMsg(`Đã lên cấp ${r.level}, trừ ${vnd(r.cost)} linh thạch.`);
      })
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };

  const bought = player.meta.reduce((sum, m) => sum + m.level, 0);
  const total = GAME_DATA.metaNodes.reduce((sum, m) => sum + m.maxLevel, 0);

  return (
    <div className="flex h-full min-h-[480px] flex-col gap-2 p-3 pb-0">
      <header className="flex items-center gap-3">
        <h1 className="m-0 whitespace-nowrap text-2xl font-normal text-gold">
          <Link to="/" className="text-muted no-underline" aria-label="Quay lại Động phủ">
            ‹{" "}
          </Link>
          Linh mạch
        </h1>
        <div className="flex-1">
          <ProgressBar value={bought / total} label="Linh mạch đã khai" color="var(--color-qi)" />
        </div>
        <span className="text-lg text-muted">
          {bought}/{total}
        </span>
      </header>
      <TreeView
        className="flex-1"
        nodes={nodes}
        focusId={GAME_DATA.metaNodes[0]?.id}
        selectedId={sel}
        onSelect={(id) => {
          setSel(id);
          setMsg(null);
        }}
        renderIcon={(n) => {
          const m = byId.get(n.id);
          if (!m) return null;
          const icon = metaIcon(m);
          return icon ? (
            <SmallIcon icon={icon} zoom={2} />
          ) : (
            <span className="text-2xl text-gold">{metaGlyph(m)}</span>
          );
        }}
      />

      {node ? (
        <NodeCard
          node={node}
          level={level(node.id)}
          stones={stones}
          busy={busy}
          locked={metaBlocker(node, player.meta) === "LOCKED"}
          requires={node.requires.map((r) => byId.get(r)?.name ?? r)}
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
  locked: boolean;
  requires: string[];
  msg: string | null;
  onBuy: () => void;
}) {
  const { node, level } = props;
  const max = level >= node.maxLevel;
  const cost = metaCost(node, level);
  return (
    <Card className="flex flex-col gap-1.5 text-lg">
      <div className="flex items-baseline justify-between">
        <span className="text-2xl text-gold">{node.name}</span>
        <span className="text-muted">
          Cấp {level}/{node.maxLevel}
        </span>
      </div>
      <p className="m-0 text-muted">{node.desc}</p>
      <p className="m-0">
        {metaEffectText(node.effect, level) || "Chưa có"}
        {max ? null : (
          <span className="text-jade"> → {metaEffectText(node.effect, level + 1)}</span>
        )}
      </p>
      <p role="status" className="m-0 min-h-6 text-base text-gold">
        {props.msg ?? (props.locked ? `Cần mở trước: ${props.requires.join(", ")}` : "")}
      </p>
      <Button
        variant="primary"
        className="flex items-center justify-center gap-2"
        disabled={props.busy || max || props.locked || props.stones < cost}
        onClick={props.onBuy}
      >
        {max ? (
          "Đã tối đa"
        ) : (
          <>
            {level > 0 ? "Nâng cấp" : "Khai mở"} <SmallIcon icon="linh-thach" label="linh thạch" />
            {vnd(cost)}
          </>
        )}
      </Button>
    </Card>
  );
}
