import {
  ALCHEMY_RULES,
  type FuseHerbResult,
  fusedQuality,
  GAME_DATA,
  nextGate,
  QUALITIES,
  type QualityId,
} from "@tt/shared";
import { useState } from "react";
import { useGame, usePlayer } from "../api/game.tsx";
import { useSelectedRow } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { Fx } from "../components/ui/Fx.tsx";
import { Kv, Stepper } from "../components/ui/Kit.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { AlchemyIcon } from "../components/ui/SheetIcon.tsx";
import { Shine } from "../components/ui/Shine.tsx";
import { herbName, recipeOf } from "./pill-text.ts";

const q = (id: string) => QUALITIES.find((x) => x.id === id);

/** Ghép thảo dược cùng phẩm lên phẩm kế tiếp, mở từ mục Thảo dược trong Hành trang. */
export function GhepThaoDuoc({
  code,
  quality,
  onClose,
}: {
  code: string;
  quality: QualityId;
  onClose: () => void;
}) {
  const player = usePlayer();
  const { act } = useGame();
  const me = useSelectedRow(player);
  const [times, setTimes] = useState(1);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ no: number; result: FuseHerbResult } | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!player) return null;

  const to = fusedQuality(quality);
  if (!to)
    return (
      <Modal open title={`Ghép ${herbName(code)}`} onClose={onClose}>
        <p className="m-0 text-lg text-muted">
          {herbName(code)} đã ở {q(quality)?.name}, không ghép lên được nữa.
        </p>
      </Modal>
    );

  const have = (id: QualityId) =>
    player.stacks.find((s) => s.code === code && s.quality === id)?.qty ?? 0;
  const each = ALCHEMY_RULES.fuseCount;
  const most = Math.min(999, Math.floor(have(quality) / each));

  // Ghép hết rồi mới biết thiếu cây luyện đan độ kiếp thì kẹt ở bình cảnh, nên nhắc trước.
  const gatePill = recipeOf(nextGate(me.realmLevel, GAME_DATA.realms)?.breakthrough?.pill ?? "");
  const gateNeed = gatePill?.herbs.find((h) => h.herb === code)?.qty;

  const fuse = (times: number) => {
    setBusy(true);
    setError(null);
    act<FuseHerbResult>("/herbs/fuse", { code, quality, times })
      .then((result) => setDone((d) => ({ no: (d?.no ?? 0) + 1, result })))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setBusy(false));
  };

  const n = Math.max(1, Math.min(times, most));
  const side = (id: QualityId, qty: number) => (
    <span
      className="px-frame relative grid size-24 place-items-center bg-panel-2"
      style={{ ["--px-c" as string]: q(id)?.color }}
    >
      <AlchemyIcon code={code} zoom={2} />
      <Shine quality={id} seed={code} />
      <span className="absolute bottom-1 right-1.5 text-xl leading-none">{qty}</span>
      {id === to && done ? <Fx key={done.no} name="collect-burst" className="absolute" /> : null}
    </span>
  );
  const name = (id: QualityId) => <span style={{ color: q(id)?.color }}>{q(id)?.name}</span>;

  return (
    <Modal
      open
      title={`Ghép ${herbName(code)}`}
      onClose={onClose}
      footer={
        <>
          {error ? <p className="m-0 text-lg text-[#ff8f85]">{error}</p> : null}
          {done ? (
            <p role="status" className="m-0 text-center text-lg leading-tight text-jade">
              Ghép {done.result.used} cây được {done.result.qty} {herbName(code)}{" "}
              {q(done.result.quality)?.name}.
            </p>
          ) : null}
          <Button
            variant="gold"
            className="min-h-14 text-2xl"
            disabled={busy || most === 0}
            sub={most > 0 ? `tốn ${n * each} cây` : undefined}
            onClick={() => fuse(n)}
          >
            {most > 0 ? `Ghép ${n} lần` : `Cần ${each} cây để ghép`}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3 text-lg">
        <div className="flex items-center justify-center gap-4 py-1">
          {side(quality, each)}
          <span aria-hidden className="text-4xl text-gold">
            →
          </span>
          {side(to, 1)}
        </div>
        <p className="m-0 text-center leading-tight">
          {each} cây {name(quality)} thành 1 cây {name(to)}
        </p>
        {most > 1 ? (
          <Stepper
            label="Số lần ghép"
            value={n}
            max={most}
            onChange={setTimes}
            unit=" lần"
            all="Tối đa"
          />
        ) : null}
        <div className="px-inset px-2.5 py-2">
          <Kv name={name(quality)}>
            {have(quality)}
            {most > 0 ? (
              <span className="text-[#ff8f85]"> → {have(quality) - n * each}</span>
            ) : null}
          </Kv>
          <Kv name={name(to)}>
            {have(to)}
            {most > 0 ? <span className="text-jade"> → {have(to) + n}</span> : null}
          </Kv>
        </div>
        {gatePill && gateNeed ? (
          <p className="m-0 text-base leading-tight text-gold">
            {gatePill.name} để độ kiếp sắp tới cần {gateNeed} cây này mỗi mẻ, nên chừa lại vài mẻ.
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
