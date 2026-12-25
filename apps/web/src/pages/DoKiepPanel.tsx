import {
  BREAKTHROUGH_PILLS,
  BREAKTHROUGH_RULES,
  type BreakthroughResult,
  breakthroughChance,
  breakthroughRisk,
  breakthroughTarget,
  type GameState,
  nextGate,
  QUALITIES,
  type QualityId,
  REALMS,
  type SupportPill,
  TRIBULATION_PILLS,
} from "@tt/shared";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { api } from "../api/client.ts";
import { type Player, useGame } from "../api/game.tsx";
import { audio } from "../audio/audio.ts";
import { Fx } from "../components/ui/Fx.tsx";
import { Button } from "../components/ui/Button.tsx";
import { AlchemyIcon, CharacterIcon } from "../components/ui/SheetIcon.tsx";
import { TamMa } from "./TamMa.tsx";
import { supportText } from "./pill-text.ts";
import { assetUrl } from "../asset.ts";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const fmt = (n: number) => n.toLocaleString("vi-VN");
const pct = (v: number) => `${Math.round(v * 100)}%`;
const quality = (id: string) => QUALITIES.find((q) => q.id === id);

type Stacks = Player["stacks"];

/** Phẩm cao nhất đang có của một loại đan. */
export function bestQuality(stacks: Stacks, code: string | undefined): QualityId | null {
  const tier = (q: string) => quality(q)?.tier ?? 0;
  const own = stacks.filter((s) => s.code === code && s.qty > 0);
  return own.sort((a, b) => tier(b.quality) - tier(a.quality))[0]?.quality ?? null;
}

const countOf = (stacks: Stacks, code: string | undefined) =>
  stacks.reduce((n, s) => n + (s.code === code ? s.qty : 0), 0);

/** Từ nút "Đột phá ngay" ở tổng kết (/#do-kiep) thì cuộn thẳng tới đây. */
const scrollToMe = (el: HTMLElement | null) => {
  if (el && location.hash === "#do-kiep") el.scrollIntoView({ block: "start" });
};

interface Props {
  realmLevel: number;
  cultivationExp: number;
  stacks: Stacks;
  characterId: string;
}

/** Độ kiếp lên đại cảnh giới (mục 1.3): chọn đan hỗ trợ, xem tỉ lệ và mất mát, rồi chịu lôi. */
export function DoKiepPanel({ realmLevel, cultivationExp, stacks, characterId }: Props) {
  const { setState } = useGame();
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; good: boolean } | null>(null);

  const target = breakthroughTarget(realmLevel, cultivationExp, REALMS);
  const gate = target ?? nextGate(realmLevel, REALMS);
  const pillId = gate?.breakthrough?.pill;
  const pillName = BREAKTHROUGH_PILLS.find((p) => p.id === pillId)?.name ?? "";
  const best = bestQuality(stacks, pillId);
  const supports: SupportPill[] = picked.flatMap((code) => {
    const q = bestQuality(stacks, code);
    return q ? [{ code, quality: q }] : [];
  });

  const go = () => {
    if (!best) return;
    setBusy(true);
    setMessage(null);
    // Kết quả chỉ hiện sau khi lôi đánh xong.
    Promise.all([
      api<{ result: BreakthroughResult; state: GameState }>("POST", "/cultivation/breakthrough", {
        characterId,
        pillQuality: best,
        supports,
      }),
      new Promise((r) => setTimeout(r, STRIKES * STRIKE_MS)),
    ])
      .then(async ([{ result, state }]) => {
        setPicked([]);
        setMessage(
          result.success
            ? { text: `Độ kiếp thành công: ${REALMS[result.realmAfter]?.name}!`, good: true }
            : {
                text: `Độ kiếp thất bại, mất ${fmt(result.lostExp)} tu vi${result.heartDemon ? ` và bị Tâm ma ${BREAKTHROUGH_RULES.heartDemon.minutes} phút` : ", Hộ Mạch Đan đã chặn Tâm ma"}.`,
                good: false,
              },
        );
        if (result.success) {
          audio.play("len-cap");
          // Màn chọn Đạo chủng mở ngay khi có state mới, nên chờ một nhịp cho kịp thấy kết quả.
          await new Promise((r) => setTimeout(r, SUCCESS_MS));
        }
        setState(state);
      })
      .catch((e: unknown) => setMessage({ text: errText(e), good: false }))
      .finally(() => setBusy(false));
  };

  const chance = target && breakthroughChance(target, best ?? "pham", supports);
  const risk = target && breakthroughRisk(target, cultivationExp, supports);
  const full = chance !== null && chance >= BREAKTHROUGH_RULES.maxChance;

  return (
    <>
      {busy ? (
        <LoiKiep characterId={characterId} over={message !== null} good={message?.good === true} />
      ) : null}
      {target && !busy ? (
        <section ref={scrollToMe} aria-label="Độ kiếp" className="flex flex-col gap-2">
          <p className="m-0 flex items-baseline justify-between gap-2 text-xl">
            <span>Độ kiếp lên {target.majorName}</span>
            <span className="text-3xl text-gold" data-testid="do-kiep-chance">
              {pct(chance ?? 0)}
            </span>
          </p>
          <div className="flex items-center gap-2 text-lg">
            <AlchemyIcon code={pillId ?? ""} />
            <span className="min-w-0 flex-1 leading-tight">
              {pillName}{" "}
              {best ? (
                <>
                  <span style={{ color: quality(best)?.color }}>{quality(best)?.name}</span>{" "}
                  <span className="text-muted">×{countOf(stacks, pillId)}</span>
                </>
              ) : (
                <span className="text-[#f87171]">chưa có</span>
              )}
              <span className="block text-base text-muted">
                Bắt buộc, phẩm cao thì dễ thành hơn
              </span>
            </span>
          </div>
          {TRIBULATION_PILLS.map((p) => {
            const q = bestQuality(stacks, p.id);
            const on = q !== null && picked.includes(p.id);
            // Tỉ lệ đã chạm trần thì uống thêm chỉ phí đan.
            const useless = !on && full && p.effect.stat === "chance";
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                disabled={!q || useless}
                onClick={() => setPicked(on ? picked.filter((c) => c !== p.id) : [...picked, p.id])}
                className={`px-frame flex min-h-12 w-full items-center gap-2 px-2 py-1 text-left text-lg leading-tight text-text disabled:opacity-50 ${on ? "bg-panel-2" : "bg-panel"}`}
                style={{ ["--px-c" as string]: on ? "var(--color-gold)" : undefined }}
              >
                <AlchemyIcon code={p.id} />
                <span className="min-w-0 flex-1">
                  {p.name}{" "}
                  {q ? (
                    <>
                      <span style={{ color: quality(q)?.color }}>{quality(q)?.name}</span>{" "}
                      <span className="text-muted">×{countOf(stacks, p.id)}</span>
                    </>
                  ) : (
                    <span className="text-muted">chưa có</span>
                  )}
                  <span className="block text-base text-muted">
                    {useless ? "Tỉ lệ đã tối đa" : supportText(p.id, q ?? "pham")}
                  </span>
                </span>
                <span className={on ? "text-gold" : "text-muted"}>{on ? "Đã chọn" : "Dùng"}</span>
              </button>
            );
          })}
          <p className="m-0 text-base text-muted">
            Thất bại: mất {fmt(risk?.lostExp ?? 0)} tu vi
            {risk?.heartDemon
              ? `, Tâm ma ${BREAKTHROUGH_RULES.heartDemon.damagePct}% sát thương trong ${BREAKTHROUGH_RULES.heartDemon.minutes} phút`
              : ", không bị Tâm ma"}
            . Đan đã uống đều mất. <Link to="/them/luyen-dan">Luyện thêm đan ›</Link>
          </p>
          <Button variant="gold" disabled={!best} onClick={go}>
            {best ? "Độ kiếp" : `Cần ${pillName}`}
          </Button>
        </section>
      ) : null}
      {!target && gate ? (
        <p className="m-0 text-lg text-muted">
          Kiếp kế tiếp: {gate.majorName}, tỉ lệ gốc {pct(gate.breakthrough?.baseChance ?? 0)}.{" "}
          {best ? `Có sẵn ${pillName} ×${countOf(stacks, pillId)}.` : `Cần ${pillName}.`}
        </p>
      ) : null}
      <TamMa characterId={characterId} />
      {message ? (
        <p role="status" className={`m-0 text-xl ${message.good ? "text-gold" : "text-[#f87171]"}`}>
          {message.text}
        </p>
      ) : null}
    </>
  );
}

/** Số đo của sheet pixelfx `lightning-strike`; chỉ chạy đoạn sét đang đánh. */
const FX = { w: 240, h: 264, columns: 11, from: 18, to: 48 };
const STRIKES = 3;
const STRIKE_MS = 700;
const SUCCESS_MS = 1600;

function LoiKiep(props: { characterId: string; over: boolean; good: boolean }) {
  const { characterId, over, good } = props;
  const bolt = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (over || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let id = 0;
    let shown = -1;
    let start = 0;
    const tick = (now: number) => {
      start ||= now;
      const t = now - start;
      const strike = Math.floor(t / STRIKE_MS);
      const f = FX.from + Math.floor(((t % STRIKE_MS) / STRIKE_MS) * (FX.to - FX.from));
      if (bolt.current && f !== shown) {
        shown = f;
        const x = (f % FX.columns) * FX.w;
        const y = Math.floor(f / FX.columns) * FX.h;
        bolt.current.style.backgroundPosition = `-${x}px -${y}px`;
        bolt.current.style.transform = `scaleX(${strike % 2 ? -1 : 1})`;
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [over]);
  return (
    <div
      role="status"
      aria-label="Đang độ kiếp"
      className="px-frame relative h-[264px] overflow-hidden bg-[#0a0d14]"
    >
      <span className="absolute bottom-[26px] left-1/2 -translate-x-1/2">
        <CharacterIcon character={characterId} zoom={2} />
      </span>
      {good ? (
        <Fx name="confetti" zoom={2} className="absolute bottom-0 left-1/2 -translate-x-1/2" />
      ) : null}
      {over ? null : (
        <span
          ref={bolt}
          aria-hidden
          className="absolute bottom-0 left-1/2 -translate-x-1/2"
          style={{
            width: FX.w,
            height: FX.h,
            backgroundImage: `url(${assetUrl("fx/lightning-strike.png")})`,
            backgroundPosition: `${FX.w}px 0`,
          }}
        />
      )}
      <span className="absolute inset-x-0 top-2 text-center text-xl text-gold">
        {over ? "Lôi kiếp đã tan" : "Thiên lôi giáng xuống…"}
      </span>
    </div>
  );
}
