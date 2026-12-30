import {
  awakeningText,
  type CharacterRow,
  type ElementId,
  type GameState,
  ROOT_AFFINITY,
  ROOT_AWAKENING,
  rootDamagePct,
  rootRelation,
  rootShare,
  spiritRootInfo,
} from "@tt/shared";
import { useState } from "react";
import { api } from "../../api/client.ts";
import { useGame } from "../../api/game.tsx";
import { times } from "../../pages/mode-text.ts";
import { elementOf, ElementTag } from "./Affinity.tsx";
import { Button } from "./Button.tsx";

const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)}%`;
const tone = (v: number) => (v > 0 ? "text-jade" : v < 0 ? "text-[#ff8f85]" : "text-muted");

/** "Cộng hưởng", "Xung đột"; nhiều hệ thì gọi theo tổng. */
export function affinityName(elements: readonly ElementId[], own: ElementId): string {
  const active = elements.map((e) => rootRelation(e, own)).filter((r) => r !== "neutral");
  const [only] = active;
  if (!only) return "Không hợp không xung";
  if (active.length === 1) return ROOT_AFFINITY[only].name;
  const sum = rootDamagePct(elements, own);
  return sum > 0 ? "Hợp hệ" : sum < 0 ? "Xung đột" : "Hợp và xung bù nhau";
}

/** Tóm tắt: tên linh căn, các hệ, hệ số tu vi, và hợp hay xung với tu sĩ. */
export function RootView({ row }: { row: CharacterRow }) {
  const own = elementOf(row.id);
  if (!row.spiritRoot || !own) return null;
  const { elements } = row.spiritRoot;
  const info = spiritRootInfo(row.spiritRoot);
  const pct = rootDamagePct(elements, own);
  return (
    <span className="flex flex-wrap gap-x-2 leading-tight">
      <span className="text-gold">{info.name}</span>
      {elements.map((id) => (
        <ElementTag key={id} id={id} />
      ))}
      <span className="whitespace-nowrap text-muted">
        tu vi {times(info.cultivationMultiplier)}
      </span>
      <span className={`whitespace-nowrap ${tone(pct)}`}>
        {affinityName(elements, own)}
        {pct === 0 ? "" : `: sát thương ${signed(pct)}`}
      </span>
    </span>
  );
}

/** Mỗi hệ thức tỉnh thành hiệu ứng gì trong trận, đã chia theo số hệ. */
export function RootAwakening({ row }: { row: CharacterRow }) {
  if (!row.spiritRoot) return null;
  const { elements } = row.spiritRoot;
  const share = rootShare(elements);
  const [first, second] = ROOT_AWAKENING.atSec.map((s) => s / 60);
  return (
    <section aria-label="Thức tỉnh trong trận" className="flex flex-col gap-2 leading-tight">
      <p className="m-0 text-gold">
        Thức tỉnh trong trận
        {elements.length > 1 ? (
          <span className="text-muted"> · mỗi hệ {Math.round(share * 100)}% sức mạnh</span>
        ) : null}
      </p>
      {elements.map((e) => {
        const [wake, peak] = awakeningText(e, share);
        return (
          <div key={e}>
            <ElementTag id={e} />
            <span className="block">
              <span className="text-muted">Phút {first}:</span> {wake}
            </span>
            <span className="block">
              <span className="text-muted">Phút {second}:</span> {peak}
            </span>
          </div>
        );
      })}
    </section>
  );
}

/** Từng hệ trong linh căn đem lại gì cho tu sĩ này. */
export function RootDetail({ row }: { row: CharacterRow }) {
  const own = elementOf(row.id);
  if (!row.spiritRoot || !own) return null;
  return (
    <ul aria-label="Linh căn với hệ tu sĩ" className="m-0 flex list-none flex-col gap-0.5 p-0">
      {row.spiritRoot.elements.map((e) => {
        const r = ROOT_AFFINITY[rootRelation(e, own)];
        return (
          <li key={e} className="flex justify-between gap-2">
            <span>
              <ElementTag id={e} /> <span className="text-muted">{r.name}</span>
            </span>
            <span className={tone(r.damagePct)}>
              {r.damagePct === 0 ? "0%" : signed(r.damagePct)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Nút roll lại, chỉ hiện trước trận đầu của tu sĩ này. Linh căn tốt thì hỏi lại vì không lấy về được. */
export function RerollRoot({ row, compact = false }: { row: CharacterRow; compact?: boolean }) {
  const { setState } = useGame();
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const root = row.spiritRoot;
  if (!root || root.rerollsLeft <= 0) return null;
  const good = spiritRootInfo(root).cultivationMultiplier > 1;
  const roll = () => {
    if (good && !sure) return setSure(true);
    setBusy(true);
    setError(null);
    api<GameState>("POST", `/characters/${row.id}/spirit-root/reroll`)
      .then(setState)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => {
        setBusy(false);
        setSure(false);
      });
  };
  return (
    <div className={`flex flex-col gap-1 ${compact ? "max-w-[45%] shrink-0" : ""}`}>
      {sure ? (
        <p className={`m-0 text-gold ${compact ? "text-base" : "text-lg"}`}>
          {spiritRootInfo(root).name} là loại hiếm. Roll lại thì mất, không lấy về được.
        </p>
      ) : null}
      <Button disabled={busy} onClick={roll}>
        {sure
          ? "Vẫn roll lại"
          : compact
            ? `Roll lại (${root.rerollsLeft})`
            : `Roll lại linh căn (còn ${root.rerollsLeft} lần)`}
      </Button>
      {error ? (
        <p role="alert" className="m-0 text-lg text-[#f87171]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
