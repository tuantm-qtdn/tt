import {
  ALCHEMY_RULES,
  ELEMENTS,
  GAME_DATA,
  pillOf,
  QUALITIES,
  type QualityId,
  spiritRootInfo,
  type UsePillResult,
} from "@tt/shared";
import { useState } from "react";
import { useGame, usePlayer } from "../api/game.tsx";
import { useSelectedRow } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { AlchemyIcon } from "../components/ui/SheetIcon.tsx";
import { Shine } from "../components/ui/Shine.tsx";
import { GhepThaoDuoc } from "./GhepThaoDuoc.tsx";
import { TamMa } from "./TamMa.tsx";
import { herbName, pillEffectText, recipeOf } from "./pill-text.ts";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const q = (id: string) => QUALITIES.find((x) => x.id === id);

function resultText(r: UsePillResult): string {
  if (r.kind === "cultivation")
    return `Tu vi +${r.cultivationExp.toLocaleString("vi-VN")}${r.atBottleneck ? " (đã chạm bình cảnh)" : ""}. Đan độc ${r.toxicity}.`;
  if (r.kind === "buff") return `Buff có hiệu lực ${r.buff?.runsLeft ?? 0} trận kế tiếp.`;
  if (r.kind === "cleanse") return "Tâm ma đã tan.";
  return `Linh căn mới: ${spiritRootInfo({ elements: r.spiritRoot ?? [] }).name} (${(r.spiritRoot ?? []).map((id) => ELEMENTS.find((e) => e.id === id)?.name).join(", ")}).`;
}

/** Hai mục Đan dược (dùng đan) và Thảo dược trong Hành trang. */
export function DanDuocList({ show }: { show: "pills" | "herbs" }) {
  const player = usePlayer();
  const me = useSelectedRow(player);
  const { act } = useGame();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [fusing, setFusing] = useState<{ code: string; quality: QualityId } | null>(null);
  if (!player) return null;

  // Tâm ma có dòng riêng kèm đếm ngược và nút xóa.
  const buffs = player.buffs.filter((b) => b.code !== "tam-ma");
  const pills = player.stacks.filter((s) => pillOf(s.code) && s.qty > 0);
  const herbs = player.stacks.filter(
    (s) => GAME_DATA.herbs.some((h) => h.id === s.code) && s.qty > 0,
  );

  const use = (code: string, quality: QualityId) => {
    setBusy(true);
    setMsg(null);
    act<UsePillResult>("/pills/use", { characterId: me.id, code, quality })
      .then((r) => {
        setMsg(resultText(r));
      })
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };

  if (show === "herbs")
    return herbs.length === 0 ? (
      <p className="m-0 text-lg text-muted">Chưa có thảo dược. Đánh trận để nhặt.</p>
    ) : (
      <section aria-label="Thảo dược" className="grid grid-cols-4 gap-2">
        <p className="col-span-4 m-0 text-lg text-muted">
          Chạm một cây để ghép {ALCHEMY_RULES.fuseCount} cây cùng phẩm thành 1 cây phẩm trên.
        </p>
        <Modal
          open={fusing !== null}
          title={fusing ? `Ghép ${herbName(fusing.code)}` : "Ghép thảo dược"}
          onClose={() => setFusing(null)}
        >
          {fusing ? <GhepThaoDuoc {...fusing} /> : null}
        </Modal>
        {herbs.map((h) => (
          <button
            key={`${h.code}-${h.quality}`}
            type="button"
            onClick={() => setFusing({ code: h.code, quality: h.quality })}
            className="px-frame relative flex flex-col items-center gap-1 bg-panel p-1.5 text-center text-base leading-none text-text"
            style={{ ["--px-c" as string]: q(h.quality)?.color }}
          >
            <AlchemyIcon code={h.code} />
            <Shine quality={h.quality} seed={h.code} />
            {herbName(h.code)}
            <span className="text-lg leading-none text-gold">×{h.qty}</span>
            <span style={{ color: q(h.quality)?.color }}>{q(h.quality)?.name}</span>
          </button>
        ))}
      </section>
    );

  return (
    <div className="flex flex-col gap-2">
      {msg ? <Card className="text-lg text-gold">{msg}</Card> : null}
      <TamMa characterId={me.id} />
      {buffs.length > 0 ? (
        <p className="m-0 text-lg text-jade">
          Buff cho trận sau:{" "}
          {buffs.map((b) => `${recipeOf(b.code)?.name ?? b.code} (${b.runsLeft} trận)`).join(", ")}
        </p>
      ) : null}
      {pills.length > 0 ? (
        <p className="m-0 text-lg text-muted">
          Tu vi đan và Tẩy Tủy Đan dùng cho {GAME_DATA.characters.find((c) => c.id === me.id)?.name}
          .
        </p>
      ) : null}
      {pills.length === 0 ? (
        <p className="m-0 text-lg text-muted">Chưa có đan. Luyện ở Động phủ, mục Luyện đan.</p>
      ) : (
        pills.map((s) => {
          const pill = pillOf(s.code);
          if (!pill) return null;
          const r = pill.recipe;
          const usable = r.effect.kind !== "breakthrough" && r.effect.kind !== "tribulation";
          return (
            <Card key={`${s.code}-${s.quality}`} className="flex items-center gap-3">
              <span
                className="px-frame relative p-0.5"
                style={{ ["--px-c" as string]: q(s.quality)?.color }}
              >
                <AlchemyIcon code={r.id} />
                <Shine quality={s.quality} seed={s.code} />
              </span>
              <div className="min-w-0 flex-1 text-lg">
                <div>
                  {r.name} <span style={{ color: q(s.quality)?.color }}>{q(s.quality)?.name}</span>{" "}
                  {pill.pattern ? <span className="text-gold">đan văn </span> : null}
                  <span className="text-muted">×{s.qty}</span>
                </div>
                <div className="text-base text-muted">
                  {pillEffectText(r, s.quality, pill.power)}
                </div>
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
    </div>
  );
}
