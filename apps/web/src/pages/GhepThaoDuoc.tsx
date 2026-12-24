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
import { AlchemyIcon } from "../components/ui/SheetIcon.tsx";
import { Shine } from "../components/ui/Shine.tsx";
import { herbName, recipeOf } from "./pill-text.ts";

const q = (id: string) => QUALITIES.find((x) => x.id === id);

/** Ghép thảo dược cùng phẩm lên phẩm kế tiếp, mở từ mục Thảo dược trong Hành trang. */
export function GhepThaoDuoc({ code, quality }: { code: string; quality: QualityId }) {
  const player = usePlayer();
  const { act } = useGame();
  const me = useSelectedRow(player);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ no: number; result: FuseHerbResult } | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!player) return null;

  const to = fusedQuality(quality);
  if (!to)
    return (
      <p className="m-0 text-lg text-muted">
        {herbName(code)} đã ở {q(quality)?.name}, không ghép lên được nữa.
      </p>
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

  const side = (id: QualityId, qty: number) => (
    <div className="flex flex-1 flex-col items-center gap-1 text-center text-lg leading-tight">
      <span
        className="px-frame relative grid place-items-center bg-panel-2 p-1"
        style={{ ["--px-c" as string]: q(id)?.color }}
      >
        <AlchemyIcon code={code} zoom={2} />
        <Shine quality={id} seed={code} />
        {id === to && done ? <Fx key={done.no} name="collect-burst" className="absolute" /> : null}
      </span>
      <span style={{ color: q(id)?.color }}>
        {qty} cây {q(id)?.name}
      </span>
      <span className="text-base text-muted">đang có {have(id)}</span>
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        {side(quality, each)}
        <span aria-hidden className="text-3xl text-gold">
          ›
        </span>
        {side(to, 1)}
      </div>
      {gatePill && gateNeed ? (
        <p className="m-0 text-base text-gold">
          {gatePill.name} để độ kiếp sắp tới cần {gateNeed} cây này mỗi mẻ, nên chừa lại vài mẻ.
        </p>
      ) : null}
      {most > 0 ? (
        <div className="grid grid-cols-2 gap-2">
          <Button disabled={busy} onClick={() => fuse(1)}>
            Ghép 1 lần
          </Button>
          {most > 1 ? (
            <Button variant="gold" disabled={busy} onClick={() => fuse(most)}>
              Ghép {most} lần
            </Button>
          ) : null}
        </div>
      ) : (
        <Button disabled>Cần {each} cây để ghép</Button>
      )}
      {error ? <p className="m-0 text-lg text-[#f87171]">{error}</p> : null}
      {done ? (
        <p role="status" className="m-0 text-lg text-jade">
          Ghép {done.result.used} cây được {done.result.qty} {herbName(code)}{" "}
          {q(done.result.quality)?.name}.
        </p>
      ) : null}
    </div>
  );
}
