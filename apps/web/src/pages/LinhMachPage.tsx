import { GAME_DATA, metaBlocker, metaCost, metaSpent, type MetaNode } from "@tt/shared";
import { useState } from "react";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { LINH_MACH_MAP } from "../components/mach/linh-mach-map.ts";
import { blockerOf, type MachNode, nextIn, nodeState } from "../components/mach/mach-map.ts";
import { MachBar, MachChip, MachSheet } from "../components/mach/MachSheet.tsx";
import { type MachHit, MachLegend, MachView } from "../components/mach/MachView.tsx";
import { Confirm } from "../components/ui/Kit.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { FullScreen, STAGE_FLUSH } from "../components/ui/Screen.tsx";
import { SmallIcon } from "../components/ui/SheetIcon.tsx";
import { metaEffectText, metaGlyph, metaIcon } from "./meta-text.ts";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const vnd = (n: number) => n.toLocaleString("vi-VN");

const byId = new Map(GAME_DATA.metaNodes.map((m) => [m.id, m]));
const ROOT = GAME_DATA.metaNodes.find((m) => m.requires.length === 0)?.id ?? "";
const ALL = GAME_DATA.metaNodes.map((m) => m.id);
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

function MetaIcon({ node, zoom }: { node: MetaNode; zoom: 2 | 3 }) {
  if (node.id === ROOT) return <SmallIcon icon="linh-thach" zoom={zoom} />;
  const icon = metaIcon(node);
  return icon ? (
    <SmallIcon icon={icon} zoom={zoom} />
  ) : (
    <span className="text-2xl text-gold">{metaGlyph(node)}</span>
  );
}

/** Màn Linh mạch (mục 1.8b, T27): sơ đồ dùng chung cho mọi tu sĩ, mua bằng linh thạch. */
export function LinhMachPage() {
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

  const stones = player.currencies["linh-thach"] ?? 0;
  const levelOf = (id: string) => player.meta.find((m) => m.nodeId === id)?.level ?? 0;
  const stateOf = (m: MetaNode) => {
    const block = metaBlocker(m, player.meta, GAME_DATA);
    return nodeState(block === "MAX", block === null, stones >= metaCost(m, levelOf(m.id)));
  };
  const nodes: MachNode[] = GAME_DATA.metaNodes.map((m) => ({
    id: m.id,
    requires: m.requires,
    anyOf: m.anyOf,
    label: m.name,
    badge: `${levelOf(m.id)}/${m.maxLevel}`,
    progress: levelOf(m.id) / m.maxLevel,
    state: stateOf(m),
  }));

  const level = levelOf(sel);
  const max = level >= node.maxLevel;
  const cost = metaCost(node, level);
  const locked = lockText(node, player.meta);
  const now = metaEffectText(node.effect, level);

  const pick = (id: string) => {
    setSel(id);
    setMsg(null);
  };
  const glideTo = (id: string) => {
    pick(id);
    setNear(true);
  };
  // Trong hình đang xem, rẻ trước.
  const shown = (group === null ? undefined : LINH_MACH_MAP.groups[group]?.nodes) ?? ALL;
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
      const r = await act<{ level: number; cost: number }>("/meta/upgrade", { nodeId: node.id });
      setHit((h) => ({
        no: (h?.no ?? 0) + 1,
        id: node.id,
        // Linh khí chỉ chạy tới lúc mới khai mở.
        from: level > 0 ? null : (node.requires[0] ?? null),
        text: metaEffectText(node.effect, r.level) || `Cấp ${r.level}`,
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
    act<{ refunded: number }>("/meta/reset")
      .then((r) => setMsg(`Đã tẩy tủy, hoàn ${vnd(r.refunded)} linh thạch.`))
      .catch((e: unknown) => setMsg(errText(e)));
  };

  return (
    <FullScreen split>
      <div role="group" aria-label="Xem hình" className="grid h-[58px] shrink-0 grid-cols-5 bg-bar">
        {[null, ...LINH_MACH_MAP.groups.keys()].map((i) => {
          const g = i === null ? undefined : LINH_MACH_MAP.groups[i];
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
          map={LINH_MACH_MAP}
          nodes={nodes}
          near={near}
          group={group}
          hit={hit}
          rootId={ROOT}
          selectedId={sel}
          onSelect={pick}
          renderIcon={(n, size) => {
            const m = byId.get(n.id);
            return m ? <MetaIcon node={m} zoom={size > 60 ? 3 : 2} /> : null;
          }}
        />
        <MachBar>
          <MachChip disabled={player.meta.length === 0} onClick={() => setPopup("reset")}>
            Tẩy tủy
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
        icon={<MetaIcon node={node} zoom={3} />}
        name={node.name}
        side={`Cấp ${level}/${node.maxLevel}`}
        effect={
          <>
            {now || <span className="text-muted">Chưa mở</span>}
            {max ? null : (
              <span className="text-jade"> → {metaEffectText(node.effect, level + 1)}</span>
            )}
          </>
        }
        note={
          msg ??
          (locked ||
            (max ? "" : stones < cost ? "Chưa đủ linh thạch." : "Giữ nút để nâng liên tục."))
        }
        onNext={next ? () => glideTo(next) : null}
        unlock={
          locked && blocker !== sel
            ? { text: "Tới nút cần mở trước", go: () => glideTo(blocker) }
            : null
        }
        run={buy}
        disabled={max || locked !== "" || stones < cost}
        action={
          max ? (
            "Đã tối đa"
          ) : (
            <>
              {level > 0 ? "Nâng" : "Khai mở"} <SmallIcon icon="linh-thach" label="linh thạch" />
              {vnd(cost)}
            </>
          )
        }
      />
      <Confirm
        open={popup === "reset"}
        title="Tẩy tủy?"
        yes="Tẩy tủy"
        onYes={reset}
        onNo={() => setPopup(null)}
      >
        <p className="m-0">Mọi điểm về cấp 0, nhận lại đủ linh thạch đã dùng:</p>
        <p className="m-0 text-2xl text-gold">
          <SmallIcon icon="linh-thach" label="linh thạch" /> {vnd(metaSpent(player.meta))}
        </p>
      </Confirm>
      <Modal open={popup === "info"} title="Linh mạch" onClose={() => setPopup(null)}>
        <p className="m-0 mb-3 text-lg">Mua bằng linh thạch, mọi tu sĩ cùng hưởng.</p>
        <ul className="m-0 mb-4 grid list-none grid-cols-2 gap-1 p-0 text-lg">
          {LINH_MACH_MAP.groups.map((g) => (
            <li key={g.name}>
              <span style={{ color: g.color }}>{g.name}</span>: {g.sub}
            </li>
          ))}
        </ul>
        <MachLegend shortcuts />
      </Modal>
    </FullScreen>
  );
}
