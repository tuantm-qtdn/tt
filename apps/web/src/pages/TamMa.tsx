import {
  BREAKTHROUGH_RULES,
  type BuffView,
  buffActive,
  CLEANSE_PILL,
  QUALITIES,
  stackName,
  type UsePillResult,
} from "@tt/shared";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useGame, usePlayer } from "../api/game.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Fx } from "../components/ui/Fx.tsx";
import { AlchemyIcon } from "../components/ui/SheetIcon.tsx";

/** Thời gian còn lại dạng phút:giây; buff tính theo trận thì là số trận. */
export function buffLeftText(b: BuffView, now: number): string {
  if (b.expiresAt === null) return `${b.runsLeft} trận`;
  const sec = Math.max(0, Math.ceil((Date.parse(b.expiresAt) - now) / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}

/** Tâm ma đang ám một tu sĩ: còn bao lâu, và nút uống đan để xóa. Không bị thì không hiện gì. */
export function TamMa({ characterId }: { characterId: string }) {
  const player = usePlayer();
  const { refresh, act } = useGame();
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const demon = player?.buffs.find(
    (b) =>
      b.code === BREAKTHROUGH_RULES.heartDemon.code &&
      b.characterId === characterId &&
      buffActive(b, now),
  );
  const timed = demon !== undefined && demon.expiresAt !== null;
  useEffect(() => {
    if (!timed) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [timed]);
  // Vừa hết giờ: tải lại state để chỉ số và lực chiến trên các màn khác bỏ Tâm ma.
  const stale = player?.buffs.some((b) => b.expiresAt !== null && !buffActive(b, now)) ?? false;
  useEffect(() => {
    if (stale) void refresh();
  }, [stale, refresh]);
  if (!player || !demon) return null;

  // Phẩm nào cũng xóa được như nhau, nên uống viên phẩm thấp nhất.
  const own = player.stacks.filter((s) => s.code === CLEANSE_PILL && s.qty > 0);
  const pill = QUALITIES.flatMap((q) => own.find((s) => s.quality === q.id) ?? [])[0];
  const count = own.reduce((n, s) => n + s.qty, 0);
  const name = stackName(CLEANSE_PILL);

  const cleanse = () => {
    if (!pill) return;
    setBusy(true);
    setError(null);
    act<UsePillResult>("/pills/use", {
      characterId,
      code: CLEANSE_PILL,
      quality: pill.quality,
    })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setBusy(false));
  };

  return (
    <div className="flex shrink-0 items-center gap-2 text-lg leading-tight">
      <Fx name="glitch" loop />
      <span className="min-w-0 flex-1 text-base leading-tight text-[#f87171]">
        Tâm ma {demon.value}% sát thương, còn{" "}
        <span data-testid="tam-ma-con">{buffLeftText(demon, now)}</span>
        {error ? <span className="block">{error}</span> : null}
        {pill ? null : (
          <Link to="/them/luyen-dan" className="block text-base">
            Luyện {name} để xóa ›
          </Link>
        )}
      </span>
      {pill ? (
        <Button
          className="shrink-0 whitespace-nowrap px-2! text-lg"
          disabled={busy}
          onClick={cleanse}
        >
          <AlchemyIcon code={CLEANSE_PILL} /> Xóa ({count} đan)
        </Button>
      ) : null}
    </div>
  );
}
