import {
  type Character,
  type CharacterRow,
  GAME_DATA,
  meridianBlocker,
  type MeridianNode,
  meridianStats,
  meridianTree,
} from "@tt/shared";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { kinhMachMap, kinhMachName } from "../components/mach/kinh-mach-map.ts";
import { blockerOf, type MachNode, nextIn, nodeState } from "../components/mach/mach-map.ts";
import { MachBar, MachChip, MachSheet } from "../components/mach/MachSheet.tsx";
import { type MachHit, MachLegend, MachView } from "../components/mach/MachView.tsx";
import { DoiTuSi } from "../components/ui/DoiTuSi.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { FullScreen, STAGE_FLUSH } from "../components/ui/Screen.tsx";
import { CharacterIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import { fmtStat } from "./HanhTrangPage.tsx";
import { meridianText } from "./meta-text.ts";
import { masteryView } from "./TuSiPage.tsx";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
/** Chờ linh khí chạy tới huyệt vừa mở rồi mới lướt sang huyệt kế tiếp. */
const LINGER = 330;

/** Các huyệt làm được ngay; hết điểm thì là các huyệt chỉ còn thiếu điểm. */
function reachable(tree: readonly MeridianNode[], opened: readonly string[], points: number) {
  const by = (want: null | "POINTS") =>
    tree.filter((n) => meridianBlocker(n, opened, points) === want);
  const open = by(null);
  return open.length > 0 ? open : by("POINTS");
}

/** Kinh mạch đồ của một tu sĩ (mục 1.8b, T27): mở huyệt bằng điểm thông thạo, mỗi tu sĩ một hình. */
export function KinhMachPage() {
  const { id = "" } = useParams();
  const player = usePlayer();
  if (!player) return null;
  const def = GAME_DATA.characters.find((c) => c.id === id);
  const row = player.characters.find((c) => c.id === id);
  if (!def || !row?.unlocked)
    return (
      <div className="p-4 text-lg">
        Tu sĩ này chưa mở khóa. <Link to="/tu-si">Về màn Tu sĩ</Link>
      </div>
    );
  return <KinhMach key={id} player={player} def={def} row={row} />;
}

function KinhMach({ player, def, row }: { player: Player; def: Character; row: CharacterRow }) {
  const id = def.id;
  const { act } = useGame();
  const navigate = useNavigate();
  const map = useMemo(() => kinhMachMap(id), [id]);
  const tree = useMemo(() => meridianTree(id, GAME_DATA), [id]);
  const opened = row.meridians;
  const m = masteryView(id, row.masteryExp, opened);
  const goals = reachable(tree, opened, m.points);
  const [sel, setSel] = useState(goals[0]?.id ?? "dan-dien");
  const [near, setNear] = useState(true);
  const [hit, setHit] = useState<MachHit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [popup, setPopup] = useState<"total" | "character" | null>(null);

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
  const node = tree.find((n) => n.id === sel);
  if (!node) return null;
  const block = meridianBlocker(node, opened, m.points);
  const vessel = map.groups.find((g) => g.nodes.includes(node.id));
  const missing = node.requires.filter((r) => !opened.includes(r));
  const nameOf = (x: string) => tree.find((n) => n.id === x)?.name ?? x;
  const icon = (x: string, zoom: 2 | 3) => {
    const stat = tree.find((n) => n.id === x)?.stats[0]?.stat;
    return stat ? <SmallIcon icon={`stat-${stat}`} zoom={zoom} /> : null;
  };

  const pick = (next: string) => {
    setSel(next);
    setError(null);
  };
  const glideTo = (next: string) => {
    pick(next);
    setNear(true);
  };
  const next = nextIn(
    goals.map((n) => n.id),
    sel,
  );

  /** Mở huyệt đang chọn rồi tự chuyển sang huyệt kế tiếp, ưu tiên huyệt nối liền. */
  const open = async () => {
    setError(null);
    try {
      await act(`/characters/${id}/meridians`, { nodeId: node.id });
    } catch (e) {
      setError(errText(e));
      return false;
    }
    setHit((h) => ({
      no: (h?.no ?? 0) + 1,
      id: node.id,
      from: node.requires[0] ?? null,
      text: meridianText(node),
    }));
    await new Promise((r) => setTimeout(r, LINGER));
    const after = reachable(tree, [...opened, node.id], m.points - node.cost);
    const to = after.find((n) => n.requires.includes(node.id)) ?? after[0];
    // Người chơi đã tự chọn huyệt khác trong lúc chờ thì thôi.
    if (to) setSel((cur) => (cur === node.id ? to.id : cur));
    return true;
  };

  const why = {
    LOCKED: `${node.requires.length > 1 ? "Cần đủ, còn thiếu" : "Cần mở trước"}: ${missing.map(nameOf).join(", ")}`,
    POINTS: `Cần ${node.cost} điểm, đang có ${m.points}. Mỗi cấp thông thạo cho 1 điểm.`,
    OPEN: "",
  };

  return (
    <FullScreen split>
      <div className={`relative min-h-44 flex-1 ${STAGE_FLUSH}`}>
        <MachView
          map={map}
          nodes={nodes}
          near={near}
          hit={hit}
          selectedId={sel}
          onSelect={pick}
          renderIcon={(n, size) => icon(n.id, size > 64 ? 3 : 2)}
        />
        <MachBar>
          <MachChip label="Đổi tu sĩ" onClick={() => setPopup("character")}>
            <CharacterIcon character={id} />
            <span aria-hidden>⇄</span>
          </MachChip>
          <span className="flex gap-2">
            <MachChip onClick={() => setPopup("total")}>
              {opened.length}/{tree.length} huyệt
            </MachChip>
            <MachChip onClick={() => setNear(!near)}>{near ? "Toàn cảnh" : "Lại gần"}</MachChip>
          </span>
        </MachBar>
      </div>
      <MachSheet
        icon={icon(node.id, 3)}
        name={node.name}
        side={
          block === "OPEN" ? (
            <span className="text-jade">đã thông</span>
          ) : vessel ? (
            <span style={{ color: vessel.color }}>{vessel.name}</span>
          ) : null
        }
        effect={meridianText(node)}
        note={error ?? (block === null ? "Giữ nút để đả thông liên tục." : why[block])}
        onNext={next ? () => glideTo(next) : null}
        unlock={
          block === "LOCKED"
            ? {
                text: "Tới huyệt cần mở trước",
                go: () =>
                  glideTo(
                    blockerOf(
                      node.id,
                      (x) => tree.find((n) => n.id === x)?.requires ?? [],
                      (x) => opened.includes(x),
                    ),
                  ),
              }
            : null
        }
        run={open}
        disabled={block !== null}
        action={
          block === "OPEN" ? (
            "Đã đả thông"
          ) : (
            <>
              Đả thông <span className="text-lg leading-none">{node.cost} điểm</span>
            </>
          )
        }
      />
      <DoiTuSi
        player={player}
        open={popup === "character"}
        onClose={() => setPopup(null)}
        onPick={(to) => void navigate(`/tu-si/${to}/kinh-mach`, { replace: true })}
      />
      <Modal
        open={popup === "total"}
        title={`Kinh mạch ${kinhMachName(id)}`}
        onClose={() => setPopup(null)}
      >
        <p className="m-0 mb-3 text-lg text-muted">
          Thông thạo cấp {m.level}. Mỗi cấp cho 1 điểm, lên theo số phút chơi bằng {def.name}.
        </p>
        <h3 className="m-0 mb-1 text-xl font-normal text-gold">Tổng chỉ số đã nhận</h3>
        <Total stats={meridianStats(id, opened, GAME_DATA)} />
        <h3 className="m-0 mb-2 mt-3 text-xl font-normal text-gold">Đường nối</h3>
        <MachLegend />
      </Modal>
    </FullScreen>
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
