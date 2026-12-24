import {
  GAME_DATA,
  meridianBlocker,
  type MeridianNode,
  meridianStats,
  meridianTree,
} from "@tt/shared";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useGame, usePlayer } from "../api/game.tsx";
import { selectCharacter } from "../app/selected-character.ts";
import { kinhMachMap, kinhMachName } from "../components/mach/kinh-mach-map.ts";
import { type MachNode, nodeState } from "../components/mach/mach-map.ts";
import { MachLegend, MachView } from "../components/mach/MachView.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { PageHeader } from "../components/ui/PageHeader.tsx";
import { CharacterIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import { fmtStat } from "./HanhTrangPage.tsx";
import { meridianText } from "./meta-text.ts";
import { masteryView } from "./TuSiPage.tsx";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Kinh mạch đồ của một tu sĩ (mục 1.8b, T27): mở huyệt bằng điểm thông thạo, mỗi tu sĩ một hình. */
export function KinhMachPage() {
  const { id = "" } = useParams();
  const player = usePlayer();
  const { act } = useGame();
  const navigate = useNavigate();
  const [sel, setSel] = useState("dan-dien");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showTotal, setShowTotal] = useState(false);
  const map = useMemo(() => kinhMachMap(id), [id]);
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
  const nodes: MachNode[] = tree.map((n) => {
    const block = meridianBlocker(n, opened, m.points);
    return {
      id: n.id,
      requires: n.requires,
      label: block === "OPEN" ? n.name : `${n.name}, ${n.cost} điểm`,
      progress: block === "OPEN" ? 1 : 0,
      state: nodeState(block === "OPEN", block !== "LOCKED", block === null),
    };
  });
  const node = tree.find((n) => n.id === sel) ?? tree[0];

  const pick = (next: string) => {
    setSel(next);
    setMsg(null);
  };
  const openNode = (n: MeridianNode) => {
    setBusy(true);
    setMsg(null);
    act(`/characters/${id}/meridians`, { nodeId: n.id })
      .then(() => setMsg(`Đã đả thông ${n.name}.`))
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <div className="flex h-full min-h-[480px] flex-col gap-2 p-3 pb-0">
      <PageHeader title={def.name} to="/tu-si" backLabel="Quay lại Tu sĩ">
        <span className="shrink-0 text-lg">{m.points} điểm</span>
        <Button className="px-2! text-lg!" onClick={() => setShowTotal(true)}>
          {opened.length}/{tree.length} huyệt
        </Button>
      </PageHeader>
      <div role="group" aria-label="Chọn tu sĩ" className="flex shrink-0 gap-1.5 overflow-x-auto">
        {player.characters
          .filter((c) => c.unlocked)
          .map((c) => (
            <button
              key={c.id}
              type="button"
              aria-label={GAME_DATA.characters.find((x) => x.id === c.id)?.name ?? c.id}
              aria-pressed={c.id === id}
              onClick={(e) => {
                e.currentTarget.scrollIntoView({ inline: "center", block: "nearest" });
                selectCharacter(c.id);
                pick("dan-dien");
                void navigate(`/tu-si/${c.id}/kinh-mach`, { replace: true });
              }}
              className={`px-frame grid size-11 shrink-0 place-items-center ${
                c.id === id ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel-2"
              }`}
            >
              <CharacterIcon character={c.id} />
            </button>
          ))}
      </div>
      <MachView
        map={map}
        nodes={nodes}
        selectedId={node?.id ?? null}
        onSelect={pick}
        renderIcon={(n, size) => {
          const stat = tree.find((x) => x.id === n.id)?.stats[0]?.stat;
          return stat ? <SmallIcon icon={`stat-${stat}`} zoom={size > 64 ? 3 : 2} /> : null;
        }}
      />
      <MachLegend />
      {node ? (
        <NodeCard
          node={node}
          vessel={map.groups.find((g) => g.nodes.includes(node.id))}
          block={meridianBlocker(node, opened, m.points)}
          points={m.points}
          missing={node.requires
            .filter((r) => !opened.includes(r))
            .map((r) => tree.find((x) => x.id === r)?.name ?? r)}
          busy={busy}
          msg={msg}
          onOpen={() => openNode(node)}
        />
      ) : null}
      <Modal
        open={showTotal}
        title={`Kinh mạch ${kinhMachName(id)}`}
        onClose={() => setShowTotal(false)}
      >
        <p className="m-0 mb-3 text-lg text-muted">
          Thông thạo cấp {m.level}. Mỗi cấp cho 1 điểm, lên theo số phút chơi bằng {def.name}.
        </p>
        <h3 className="m-0 mb-1 text-xl font-normal text-gold">Tổng chỉ số đã nhận</h3>
        <Total stats={meridianStats(id, opened, GAME_DATA)} />
      </Modal>
    </div>
  );
}

function Total({ stats }: { stats: ReturnType<typeof meridianStats> }) {
  const rows = Object.entries(stats) as [Parameters<typeof fmtStat>[0], number][];
  if (rows.length === 0) return <p className="m-0 text-lg text-muted">Chưa mở huyệt nào.</p>;
  return (
    <ul className="m-0 grid list-none grid-cols-2 gap-x-3 p-0 text-lg">
      {rows.map(([k, v]) => (
        <li key={k}>{fmtStat(k, v)}</li>
      ))}
    </ul>
  );
}

function NodeCard(props: {
  node: MeridianNode;
  vessel: { name: string; color: string } | undefined;
  block: ReturnType<typeof meridianBlocker>;
  points: number;
  /** Tên các huyệt trước còn chưa mở. */
  missing: readonly string[];
  busy: boolean;
  msg: string | null;
  onOpen: () => void;
}) {
  const { node, vessel, block } = props;
  const why =
    block === "LOCKED"
      ? `${node.requires.length > 1 ? "Cần đủ, còn thiếu" : "Cần mở trước"}: ${props.missing.join(", ")}`
      : block === "POINTS"
        ? `Cần ${node.cost} điểm, đang có ${props.points}.`
        : "";
  return (
    <Card className="flex min-h-34 flex-col gap-1 text-lg">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-2xl text-gold">{node.name}</span>
        <span className="shrink-0 text-muted">{node.cost} điểm</span>
      </div>
      <p className="m-0">
        {meridianText(node)}
        {vessel ? <span style={{ color: vessel.color }}> · {vessel.name}</span> : null}
      </p>
      <div className="mt-auto flex items-center gap-2">
        <p role="status" className="m-0 min-w-0 flex-1 text-base text-gold">
          {props.msg ?? why}
        </p>
        <Button
          variant="primary"
          className="shrink-0"
          disabled={props.busy || block !== null}
          onClick={props.onOpen}
        >
          {block === "OPEN" ? "Đã đả thông" : "Đả thông"}
        </Button>
      </div>
    </Card>
  );
}
