import { GAME_DATA, metaBlocker, metaCost, type MetaNode } from "@tt/shared";
import { useState } from "react";
import { Link } from "react-router";
import { api } from "../api/client.ts";
import { useGame, usePlayer } from "../api/game.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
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
        setMsg(`${m.name} lên cấp ${r.level} (−${vnd(r.cost)} linh thạch).`);
      })
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <div className="flex flex-col gap-3 p-4">
      <header className="flex items-baseline justify-between">
        <h1 className="m-0 text-3xl text-gold">
          <Link to="/them" className="text-muted no-underline" aria-label="Quay lại Thêm">
            ‹{" "}
          </Link>
          Linh mạch
        </h1>
        <span className="flex items-center gap-1 text-lg">
          <SmallIcon icon="linh-thach" label="Linh thạch" />
          {vnd(stones)}
        </span>
      </header>
      <p className="m-0 text-lg text-muted">
        Dùng chung cho mọi tu sĩ, tác dụng từ trận kế tiếp. Kéo để xem, chụm hai ngón hoặc bấm +/−.
      </p>

      <TreeView
        nodes={nodes}
        focusId={GAME_DATA.metaNodes[0]?.id}
        selectedId={sel}
        onSelect={setSel}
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
          onBuy={() => buy(node)}
        />
      ) : null}
      {msg ? <Card className="text-lg text-gold">{msg}</Card> : null}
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
  onBuy: () => void;
}) {
  const { node, level } = props;
  const max = level >= node.maxLevel;
  const cost = metaCost(node, level);
  return (
    <Card className="flex flex-col gap-1 text-lg">
      <div className="flex items-baseline justify-between">
        <span className="text-2xl text-gold">{node.name}</span>
        <span className="text-muted">
          Cấp {level}/{node.maxLevel}
        </span>
      </div>
      <p className="m-0 text-muted">{node.desc}</p>
      {level > 0 ? <p className="m-0">Hiện tại: {metaEffectText(node.effect, level)}</p> : null}
      {!max ? (
        <p className="m-0 text-jade">Cấp sau: {metaEffectText(node.effect, level + 1)}</p>
      ) : null}
      {props.locked ? (
        <p className="m-0 text-muted">Cần mở trước: {props.requires.join(", ")}</p>
      ) : null}
      <Button
        variant="primary"
        disabled={props.busy || max || props.locked || props.stones < cost}
        onClick={props.onBuy}
      >
        {max ? "Đã tối đa" : `Mua: ${vnd(cost)} linh thạch`}
      </Button>
    </Card>
  );
}
