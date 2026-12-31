import {
  metaCost,
  TOWER_NODES,
  type TowerNode,
  towerNodeBlocker,
  towerTreeSpent,
} from "@tt/shared";
import { useState } from "react";
import { useGame, usePlayer } from "../api/game.tsx";
import { blockerOf, type MachNode, nextIn, nodeState } from "../components/mach/mach-map.ts";
import { MachBar, MachChip, MachSheet } from "../components/mach/MachSheet.tsx";
import { THAP_DO_MAP } from "../components/mach/thap-do-map.ts";
import { type MachHit, MachLegend, MachView } from "../components/mach/MachView.tsx";
import { Confirm } from "../components/ui/Kit.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { FullScreen, STAGE_FLUSH } from "../components/ui/Screen.tsx";
import { SmallIcon } from "../components/ui/SheetIcon.tsx";
import { towerEffectText, towerGlyph, towerIcon } from "./tower-text.ts";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const vnd = (n: number) => n.toLocaleString("vi-VN");

const byId = new Map(TOWER_NODES.map((m) => [m.id, m]));
const ROOT = TOWER_NODES.find((m) => m.requires.length === 0)?.id ?? "";
const ALL = TOWER_NODES.map((m) => m.id);
const names = (ids: readonly string[]) => ids.map((id) => byId.get(id)?.name ?? id).join(", ");

const lockText = (m: TowerNode, levelOf: (id: string) => number): string => {
  const missing = m.requires.filter((r) => levelOf(r) === 0);
  return missing.length > 0 ? `Cần mở trước: ${names(missing)}` : "";
};

function NodeIcon({ node, zoom }: { node: TowerNode; zoom: 2 | 3 }) {
  if (node.id === ROOT) return <SmallIcon icon="thap-an" zoom={zoom} />;
  const icon = towerIcon(node);
  return icon ? (
    <SmallIcon icon={icon} zoom={zoom} />
  ) : (
    <span className="text-2xl text-gold">{towerGlyph(node)}</span>
  );
}

/** Tháp đồ: cây nâng cấp chỉ có tác dụng trong Thông Thiên Tháp, mua bằng Tháp ấn, chung mọi tu sĩ. */
export function ThapDoPage() {
  const player = usePlayer();
  const { act } = useGame();
  const [sel, setSel] = useState(ROOT);
  // Màn hẹp thì toàn cảnh có nút chỉ hơn 10 px, nên mở sẵn ở mức lại gần.
  const [near, setNear] = useState(() => window.innerWidth < 380);
  const [group, setGroup] = useState<number | null>(null);
  const [hit, setHit] = useState<MachHit | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [popup, setPopup] = useState<"reset" | "info" | null>(null);
  const node = byId.get(sel);
  if (!player || !node) return null;

  const seals = player.currencies["thap-an"] ?? 0;
  const levelOf = (id: string) => player.towerTree.find((m) => m.nodeId === id)?.level ?? 0;
  const stateOf = (m: TowerNode) => {
    const block = towerNodeBlocker(m, player.towerTree);
    return nodeState(block === "MAX", block === null, seals >= metaCost(m, levelOf(m.id)));
  };
  const nodes: MachNode[] = TOWER_NODES.map((m) => ({
    id: m.id,
    requires: m.requires,
    label: m.name,
    badge: `${levelOf(m.id)}/${m.maxLevel}`,
    progress: levelOf(m.id) / m.maxLevel,
    state: stateOf(m),
  }));

  const level = levelOf(sel);
  const max = level >= node.maxLevel;
  const cost = metaCost(node, level);
  const locked = lockText(node, levelOf);
  const now = towerEffectText(node, level);

  const pick = (id: string) => {
    setSel(id);
    setMsg(null);
  };
  const glideTo = (id: string) => {
    pick(id);
    setNear(true);
  };
  // Trong hình đang xem, rẻ trước.
  const shown = (group === null ? undefined : THAP_DO_MAP.groups[group]?.nodes) ?? ALL;
  const next = nextIn(
    shown
      .flatMap((id) => byId.get(id) ?? [])
      .filter((m) => stateOf(m) === "open")
      .sort((a, b) => metaCost(a, levelOf(a.id)) - metaCost(b, levelOf(b.id)))
      .map((m) => m.id),
    sel,
  );
  const blocker = blockerOf(
    sel,
    (id) => byId.get(id)?.requires ?? [],
    (id) => levelOf(id) > 0,
  );

  const buy = async () => {
    setMsg(null);
    try {
      const r = await act<{ level: number; cost: number }>("/tower/upgrade", { nodeId: node.id });
      setHit((h) => ({
        no: (h?.no ?? 0) + 1,
        id: node.id,
        // Linh khí chỉ chạy tới lúc mới khai mở.
        from: level > 0 ? null : (node.requires[0] ?? null),
        text: towerEffectText(node, r.level) || `Cấp ${r.level}`,
      }));
      return true;
    } catch (e) {
      setMsg(errText(e));
      return false;
    }
  };
  const reset = () => {
    setPopup(null);
    setMsg(null);
    act<{ refunded: number }>("/tower/reset")
      .then((r) => setMsg(`Đã tẩy Tháp đồ, hoàn ${vnd(r.refunded)} Tháp ấn.`))
      .catch((e: unknown) => setMsg(errText(e)));
  };

  return (
    <FullScreen split>
      <div role="group" aria-label="Xem hình" className="grid h-[58px] shrink-0 grid-cols-4 bg-bar">
        {[null, ...THAP_DO_MAP.groups.keys()].map((i) => {
          const g = i === null ? undefined : THAP_DO_MAP.groups[i];
          const ids = g?.nodes ?? ALL;
          return (
            <button
              key={i}
              type="button"
              aria-pressed={group === i}
              onClick={() => {
                setGroup(i);
                setNear(false);
              }}
              className={`flex min-w-0 flex-col items-center justify-center gap-1 whitespace-nowrap text-lg leading-none ${
                group === i ? "bg-on text-gold" : "text-text"
              }`}
              style={{ boxShadow: `inset 0 -4px ${g?.color ?? "var(--color-gold)"}` }}
            >
              {g?.name ?? "Tất cả"}
              <span className="text-base leading-none text-muted">
                {ids.reduce((sum, id) => sum + levelOf(id), 0)}/
                {ids.reduce((sum, id) => sum + (byId.get(id)?.maxLevel ?? 0), 0)}
              </span>
            </button>
          );
        })}
      </div>
      <div className={`relative min-h-44 flex-1 ${STAGE_FLUSH}`}>
        <MachView
          map={THAP_DO_MAP}
          nodes={nodes}
          near={near}
          group={group}
          hit={hit}
          rootId={ROOT}
          selectedId={sel}
          onSelect={pick}
          renderIcon={(n, size) => {
            const m = byId.get(n.id);
            return m ? <NodeIcon node={m} zoom={size > 60 ? 3 : 2} /> : null;
          }}
        />
        <MachBar>
          <MachChip disabled={player.towerTree.length === 0} onClick={() => setPopup("reset")}>
            Tẩy điểm
          </MachChip>
          <span className="flex gap-2">
            <MachChip label="Chú thích sơ đồ" onClick={() => setPopup("info")}>
              i
            </MachChip>
            <MachChip onClick={() => setNear(!near)}>{near ? "Toàn cảnh" : "Lại gần"}</MachChip>
          </span>
        </MachBar>
      </div>
      <MachSheet
        icon={<NodeIcon node={node} zoom={3} />}
        name={node.name}
        side={`Cấp ${level}/${node.maxLevel}`}
        effect={
          <>
            {now || <span className="text-muted">Chưa mở</span>}
            {max ? null : <span className="text-jade"> → {towerEffectText(node, level + 1)}</span>}
          </>
        }
        note={
          msg ??
          (locked || (max ? "" : seals < cost ? "Chưa đủ Tháp ấn." : "Giữ nút để nâng liên tục."))
        }
        onNext={next ? () => glideTo(next) : null}
        unlock={
          locked && blocker !== sel
            ? { text: "Tới nút cần mở trước", go: () => glideTo(blocker) }
            : null
        }
        run={buy}
        disabled={max || locked !== "" || seals < cost}
        action={
          max ? (
            "Đã tối đa"
          ) : (
            <>
              {level > 0 ? "Nâng" : "Khai mở"} <SmallIcon icon="thap-an" label="Tháp ấn" />
              {vnd(cost)}
            </>
          )
        }
      />
      <Confirm
        open={popup === "reset"}
        title="Tẩy Tháp đồ?"
        yes="Tẩy"
        onYes={reset}
        onNo={() => setPopup(null)}
      >
        <p className="m-0">Mọi điểm về cấp 0, nhận lại đủ Tháp ấn đã dùng:</p>
        <p className="m-0 text-2xl text-gold">
          <SmallIcon icon="thap-an" label="Tháp ấn" /> {vnd(towerTreeSpent(player.towerTree))}
        </p>
      </Confirm>
      <Modal open={popup === "info"} title="Tháp đồ" onClose={() => setPopup(null)}>
        <p className="m-0 mb-3 text-lg">
          Nâng bằng Tháp ấn, nhận khi qua tầng trong Thông Thiên Tháp. Mọi tu sĩ cùng hưởng và chỉ
          có tác dụng trong tháp.
        </p>
        <ul className="m-0 mb-4 grid list-none grid-cols-2 gap-1 p-0 text-lg">
          {THAP_DO_MAP.groups.map((g) => (
            <li key={g.name}>
              <span style={{ color: g.color }}>{g.name}</span>: {g.sub}
            </li>
          ))}
        </ul>
        <MachLegend />
      </Modal>
    </FullScreen>
  );
}
