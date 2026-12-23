import {
  GAME_DATA,
  meridianBlocker,
  type MeridianNode,
  meridianStats,
  meridianTree,
} from "@tt/shared";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../api/client.ts";
import { useGame, usePlayer } from "../api/game.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { SmallIcon } from "../components/ui/SheetIcon.tsx";
import { TreeView } from "../components/tree/TreeView.tsx";
import { nodeState, type TreeNode } from "../components/tree/tree-layout.ts";
import { fmtStat } from "./HanhTrangPage.tsx";
import { meridianText } from "./meta-text.ts";
import { masteryView } from "./TuSiPage.tsx";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Kinh mạch đồ của một tu sĩ (mục 1.8b, T27): mở huyệt bằng điểm thông thạo. */
export function KinhMachPage() {
  const { id = "" } = useParams();
  const player = usePlayer();
  const { refresh } = useGame();
  const [sel, setSel] = useState<string | null>("dan-dien");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!player) return null;

  const def = GAME_DATA.characters.find((c) => c.id === id);
  const row = player.characters.find((c) => c.id === id);
  if (!def || !row?.unlocked)
    return (
      <div className="p-4 text-lg">
        Tu sĩ này chưa mở khóa. <Link to="/tu-si">Về màn Tu sĩ</Link>
      </div>
    );

  const tree = meridianTree(id, GAME_DATA);
  const opened = row.meridians;
  const m = masteryView(id, row.masteryExp, opened);
  const nodes: TreeNode[] = tree.map((n) => {
    const block = meridianBlocker(n, opened, m.points);
    return {
      id: n.id,
      x: n.x,
      y: n.y,
      requires: n.requires,
      label: n.name,
      badge: block === "OPEN" ? undefined : String(n.cost),
      state: nodeState(block === "OPEN", block !== "LOCKED", block === null),
    };
  });
  const node = tree.find((n) => n.id === sel);
  const total = meridianStats(id, opened, GAME_DATA);

  const openNode = (n: MeridianNode) => {
    setBusy(true);
    setMsg(null);
    api("POST", `/characters/${id}/meridians`, { nodeId: n.id })
      .then(async () => {
        await refresh();
        setMsg(`Đã đả thông ${n.name}.`);
      })
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <div className="flex flex-col gap-3 p-4">
      <header className="flex items-baseline justify-between">
        <h1 className="m-0 text-3xl text-gold">
          <Link to="/tu-si" className="text-muted no-underline" aria-label="Quay lại Tu sĩ">
            ‹{" "}
          </Link>
          {def.name}
        </h1>
        <span className="text-lg">
          {m.points} điểm · cấp {m.level}
        </span>
      </header>
      <p className="m-0 text-lg text-muted">
        Điểm đến từ thông thạo: mỗi cấp 1 điểm, tăng theo số phút chơi bằng {def.name}.
      </p>

      <TreeView
        nodes={nodes}
        focusId="dan-dien"
        selectedId={sel}
        onSelect={setSel}
        renderIcon={(n) => {
          const stat = tree.find((x) => x.id === n.id)?.stats[0]?.stat;
          return stat ? <SmallIcon icon={`stat-${stat}`} zoom={2} /> : null;
        }}
      />

      {node ? (
        <Card className="flex flex-col gap-1 text-lg">
          <div className="flex items-baseline justify-between">
            <span className="text-2xl text-gold">{node.name}</span>
            <span className="text-muted">{node.cost} điểm</span>
          </div>
          <p className="m-0">{meridianText(node)}</p>
          {meridianBlocker(node, opened, m.points) === "LOCKED" ? (
            <p className="m-0 text-muted">
              Cần mở trước:{" "}
              {node.requires.map((r) => tree.find((x) => x.id === r)?.name ?? r).join(", ")}
            </p>
          ) : null}
          <Button
            variant="primary"
            disabled={busy || meridianBlocker(node, opened, m.points) !== null}
            onClick={() => openNode(node)}
          >
            {opened.includes(node.id) ? "Đã đả thông" : "Đả thông"}
          </Button>
        </Card>
      ) : null}
      {msg ? <Card className="text-lg text-gold">{msg}</Card> : null}

      <Card className="text-lg">
        <h2 className="m-0 mb-1 text-xl text-muted">
          Đã mở {opened.length}/{tree.length} huyệt
        </h2>
        {Object.entries(total).length === 0 ? (
          <p className="m-0 text-muted">Chưa có.</p>
        ) : (
          Object.entries(total).map(([k, v]) => (
            <p key={k} className="m-0">
              {fmtStat(k as Parameters<typeof fmtStat>[0], v)}
            </p>
          ))
        )}
      </Card>
    </div>
  );
}
