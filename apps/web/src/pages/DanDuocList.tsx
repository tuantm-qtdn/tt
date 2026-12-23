import { GAME_DATA, QUALITIES, type QualityId, type UsePillResult } from "@tt/shared";
import { useState } from "react";
import { api } from "../api/client.ts";
import { useGame, usePlayer } from "../api/game.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { ItemIcon } from "../components/ui/SheetIcon.tsx";
import { herbName, pillEffectText, recipeOf } from "./pill-text.ts";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const q = (id: string) => QUALITIES.find((x) => x.id === id);

function resultText(r: UsePillResult): string {
  if (r.kind === "cultivation")
    return `Tu vi +${r.cultivationExp.toLocaleString("vi-VN")}${r.atBottleneck ? " (đã chạm bình cảnh)" : ""}. Đan độc ${r.toxicity}.`;
  if (r.kind === "buff") return `Buff có hiệu lực ${r.buff?.runsLeft ?? 0} trận kế tiếp.`;
  return "Linh căn đã đổi.";
}

/** Mục Đan dược trong Hành trang: dùng đan, xem thảo dược đang có. */
export function DanDuocList() {
  const player = usePlayer();
  const { refresh } = useGame();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!player) return null;

  const pills = player.stacks.filter((s) => recipeOf(s.code) && s.qty > 0);
  const herbs = player.stacks.filter(
    (s) => GAME_DATA.herbs.some((h) => h.id === s.code) && s.qty > 0,
  );

  const use = (code: string, quality: QualityId) => {
    setBusy(true);
    setMsg(null);
    api<UsePillResult>("POST", "/pills/use", { code, quality })
      .then(async (r) => {
        await refresh();
        setMsg(resultText(r));
      })
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <div className="flex flex-col gap-2">
      {msg ? <Card className="text-lg text-gold">{msg}</Card> : null}
      {player.buffs.length > 0 ? (
        <p className="m-0 text-lg text-jade">
          Buff cho trận sau:{" "}
          {player.buffs
            .map((b) => `${recipeOf(b.code)?.name ?? "Tâm ma"} (${b.runsLeft} trận)`)
            .join(", ")}
        </p>
      ) : null}
      {pills.length === 0 ? (
        <p className="m-0 text-lg text-muted">Chưa có đan. Luyện ở tab Thêm → Luyện đan.</p>
      ) : (
        pills.map((s) => {
          const r = recipeOf(s.code);
          if (!r) return null;
          const usable = r.effect.kind !== "breakthrough";
          return (
            <Card key={`${s.code}-${s.quality}`} className="flex items-center gap-3">
              <span
                className="px-frame p-0.5"
                style={{ ["--px-c" as string]: q(s.quality)?.color }}
              >
                <ItemIcon item={s.code} />
              </span>
              <div className="min-w-0 flex-1 text-lg">
                <div>
                  {r.name} <span style={{ color: q(s.quality)?.color }}>{q(s.quality)?.name}</span>{" "}
                  <span className="text-muted">×{s.qty}</span>
                </div>
                <div className="text-base text-muted">{pillEffectText(r, s.quality)}</div>
              </div>
              {usable ? (
                <Button disabled={busy} onClick={() => use(s.code, s.quality)}>
                  Dùng
                </Button>
              ) : null}
            </Card>
          );
        })
      )}
      {herbs.length > 0 ? (
        <>
          <h2 className="m-0 mt-2 text-xl text-muted">Thảo dược</h2>
          <p className="m-0 text-lg">
            {herbs.map((h, i) => (
              <span key={`${h.code}-${h.quality}`} style={{ color: q(h.quality)?.color }}>
                {i > 0 ? ", " : ""}
                {herbName(h.code)} ×{h.qty}
              </span>
            ))}
          </p>
        </>
      ) : null}
    </div>
  );
}
