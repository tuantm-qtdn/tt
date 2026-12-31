import {
  BREAKTHROUGH_PILLS,
  BREAKTHROUGH_RULES,
  type BreakthroughResult,
  breakthroughChance,
  breakthroughRisk,
  breakthroughTarget,
  characterSheet,
  GAME_DATA,
  type GameState,
  PLAIN_LOOK,
  SHEET_STATS,
  nextGate,
  QUALITIES,
  type QualityId,
  REALMS,
  type SupportPill,
  TRIBULATION_PILLS,
} from "@tt/shared";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { api } from "../api/client.ts";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { useInventory } from "../api/inventory.ts";
import { audio } from "../audio/audio.ts";
import { Fx } from "../components/ui/Fx.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { Kv, Ribbon, Section } from "../components/ui/Kit.tsx";
import { FullModal, Modal } from "../components/ui/Modal.tsx";
import { AlchemyIcon, SkillIcon } from "../components/ui/SheetIcon.tsx";
import { WornCharacter } from "../components/ui/WornCharacter.tsx";
import { TamMa } from "./TamMa.tsx";
import { fmtSheet, SHEET_STAT_INFO } from "./sheet-text.ts";
import { groundTexture } from "../game/sprite-manifest.ts";
import { supportShort } from "./pill-text.ts";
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

interface Props {
  open: boolean;
  onClose: () => void;
  realmLevel: number;
  cultivationExp: number;
  stacks: Stacks;
  characterId: string;
}

interface Outcome {
  readonly result: BreakthroughResult;
  readonly state: GameState;
  readonly expBefore: number;
}

const storm: CSSProperties = {
  backgroundImage: `linear-gradient(#0a0d1433, #0a0d14cc), url(${assetUrl(`sprites/${groundTexture("thien-kiep-dai")}.webp`)})`,
  imageRendering: "pixelated",
};

/** Độ kiếp lên đại cảnh giới (mục 1.3): chọn đan hỗ trợ, xem tỉ lệ và mất mát, rồi chịu lôi. */
export function DoKiepModal({
  open,
  onClose,
  realmLevel,
  cultivationExp,
  stacks,
  characterId,
}: Props) {
  const { setState } = useGame();
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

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
    setError(null);
    // Kết quả chỉ hiện sau khi lôi đánh xong.
    Promise.all([
      api<{ result: BreakthroughResult; state: GameState }>("POST", "/cultivation/breakthrough", {
        characterId,
        pillQuality: best,
        supports,
      }),
      new Promise((r) => setTimeout(r, STRIKES * STRIKE_MS)),
    ])
      .then(([{ result, state }]) => {
        setPicked([]);
        // Thành công thì hồ sơ mới chỉ vào khi rời màn kết quả, vì màn chọn Đạo chủng mở ngay sau đó.
        setOutcome({ result, state, expBefore: cultivationExp });
        if (result.success) audio.play("len-cap");
      })
      .catch((e: unknown) => setError(errText(e)))
      .finally(() => setBusy(false));
  };
  const leave = () => {
    if (!outcome) return;
    const { state } = outcome;
    setOutcome(null);
    onClose();
    setState(state);
  };

  const chance = target && breakthroughChance(target, best ?? "pham", supports);
  const risk = target && breakthroughRisk(target, cultivationExp, supports);
  const full = chance !== null && chance >= BREAKTHROUGH_RULES.maxChance;
  const base = gate?.breakthrough?.baseChance ?? 0;

  return (
    <>
      <Modal
        open={open && outcome === null}
        title={gate ? `Độ kiếp ${gate.majorName}` : "Độ kiếp"}
        onClose={() => {
          if (!busy) onClose();
        }}
        footer={
          target ? (
            <div className="grid grid-cols-[1fr_1.4fr] gap-2">
              <Button className="min-h-14" disabled={busy} onClick={onClose}>
                Để sau
              </Button>
              <Button
                variant="gold"
                className={`min-h-14 ${best ? "text-2xl" : "px-1! text-lg"}`}
                disabled={busy || !best}
                onClick={go}
              >
                {best ? "Độ kiếp" : `Cần ${pillName}`}
              </Button>
            </div>
          ) : null
        }
      >
        <div className="flex flex-col gap-2.5">
          {busy ? (
            <LoiKiep characterId={characterId} />
          ) : (
            <div
              className="px-frame relative h-44 overflow-hidden [--px-c:var(--color-gold)]"
              style={storm}
            >
              <span className="absolute inset-x-0 top-1 grid place-items-center">
                <SkillIcon skill="cuu-tieu-loi-kiep" zoom={2} />
              </span>
              <span className="absolute inset-x-0 bottom-1 grid place-items-center">
                <WornCharacter character={characterId} look={PLAIN_LOOK} zoom={2} />
              </span>
              <span className="absolute right-3 top-2 text-right leading-none [text-shadow:2px_2px_0_#000]">
                <span
                  className={`block text-[44px] leading-none ${(chance ?? base) >= 0.7 ? "text-jade" : "text-gold"}`}
                  data-testid="do-kiep-chance"
                >
                  {pct(chance ?? base)}
                </span>
                <span className="text-lg">{target ? "tỉ lệ thành" : "tỉ lệ gốc"}</span>
              </span>
            </div>
          )}
          {target && !busy ? (
            <>
              <Section title="Đan dùng kèm">
                <Link to="/them/luyen-dan" className="py-2 text-base text-gold no-underline">
                  Luyện thêm ›
                </Link>
              </Section>
              <div className="grid grid-cols-2 gap-2">
                <PillCard
                  code={pillId ?? ""}
                  name={pillName}
                  q={best}
                  count={countOf(stacks, pillId)}
                  on={best !== null}
                  note={best ? "bắt buộc" : "bắt buộc, chưa có"}
                />
                {TRIBULATION_PILLS.map((p) => {
                  const q = bestQuality(stacks, p.id);
                  const on = q !== null && picked.includes(p.id);
                  // Tỉ lệ đã chạm trần thì uống thêm chỉ phí đan.
                  const useless = !on && full && p.effect.stat === "chance";
                  return (
                    <PillCard
                      key={p.id}
                      code={p.id}
                      name={p.name}
                      q={q}
                      count={countOf(stacks, p.id)}
                      on={on}
                      note={!q ? "chưa có" : useless ? "tỉ lệ đã tối đa" : supportShort(p.id, q)}
                      disabled={!q || useless}
                      onClick={() =>
                        setPicked(on ? picked.filter((c) => c !== p.id) : [...picked, p.id])
                      }
                    />
                  );
                })}
              </div>
              <div className="px-inset px-2.5 py-2">
                <Kv name={`Gốc ${pct(base)}, thêm đan`}>
                  <span className="text-jade">{pct(chance ?? 0)}</span>
                </Kv>
                <Kv name="Cao nhất có thể">{pct(BREAKTHROUGH_RULES.maxChance)}</Kv>
                <Kv name="Nếu trượt">
                  <span className="text-[#ff8f85]">
                    mất {fmt(risk?.lostExp ?? 0)} tu vi
                    {risk?.heartDemon
                      ? `, Tâm ma ${BREAKTHROUGH_RULES.heartDemon.damagePct}% sát thương ${BREAKTHROUGH_RULES.heartDemon.minutes} phút`
                      : ", không bị Tâm ma"}
                  </span>
                </Kv>
                <Kv name="Đan đã uống">đều mất, dù thành hay trượt</Kv>
              </div>
            </>
          ) : null}
          {!target && gate ? (
            <div className="px-inset px-2.5 py-2">
              <Kv name="Cần">{REALMS[REALMS.indexOf(gate) - 1]?.name} và đầy tu vi</Kv>
              <Kv name={pillName}>
                {best ? (
                  <span className="text-jade">có sẵn ×{countOf(stacks, pillId)}</span>
                ) : (
                  <Link to="/them/luyen-dan" className="text-gold">
                    chưa có, luyện ngay ›
                  </Link>
                )}
              </Kv>
            </div>
          ) : null}
          <TamMa characterId={characterId} />
          {error ? (
            <p role="alert" className="m-0 text-lg text-[#ff8f85]">
              {error}
            </p>
          ) : null}
        </div>
      </Modal>
      <KetQua characterId={characterId} outcome={outcome} onLeave={leave} />
    </>
  );
}

function PillCard({
  code,
  name,
  q,
  count,
  on,
  note,
  disabled = false,
  onClick,
}: {
  code: string;
  name: string;
  q: QualityId | null;
  count: number;
  on: boolean;
  note: string;
  disabled?: boolean;
  /** Bỏ trống là đan bắt buộc, không bỏ ra được. */
  onClick?: () => void;
}) {
  const cls = `px-btn flex min-h-15 min-w-0 items-center gap-2 px-2 pb-2 pt-1.5 leading-tight ${
    on ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel"
  } ${disabled ? "opacity-50" : ""}`;
  const body = (
    <>
      <span className="relative shrink-0">
        <AlchemyIcon code={code} />
        {count > 0 ? (
          <span className="absolute -bottom-1 -right-1 bg-ink/85 px-0.5 text-base leading-[14px] text-gold">
            {count}
          </span>
        ) : null}
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span
          className="block text-lg leading-none"
          style={{ color: q ? quality(q)?.color : undefined }}
        >
          {name}
        </span>
        <span className={`mt-0.5 block text-base leading-none ${on ? "text-jade" : "text-muted"}`}>
          {note}
        </span>
      </span>
    </>
  );
  return onClick ? (
    <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick} className={cls}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Màn riêng cho khoảnh khắc qua kiếp hoặc trượt kiếp: được gì, mất gì, làm gì tiếp. */
function KetQua({
  characterId,
  outcome,
  onLeave,
}: {
  characterId: string;
  outcome: Outcome | null;
  onLeave: () => void;
}) {
  const player = usePlayer();
  const { items } = useInventory();
  const gains = useMemo(() => {
    const next = outcome?.state.player;
    if (!outcome?.result.success || !player || !next || !items) return [];
    const worn = items.filter((i) => i.equippedBy === characterId);
    const a = characterSheet(player, characterId, worn, GAME_DATA);
    const b = characterSheet(next, characterId, worn, GAME_DATA);
    return [
      ["Lực chiến", fmt(a.power), fmt(b.power)] as const,
      ...SHEET_STATS.filter((s) => a.values[s] !== b.values[s])
        .slice(0, 4)
        .map(
          (s) =>
            [SHEET_STAT_INFO[s].name, fmtSheet(s, a.values[s]), fmtSheet(s, b.values[s])] as const,
        ),
    ];
  }, [outcome, player, items, characterId]);
  const r = outcome?.result;
  const good = r?.success === true;
  const color = good ? "var(--color-gold)" : "#ff8f85";
  return (
    <FullModal
      open={outcome !== null}
      title="Kết quả độ kiếp"
      onClose={onLeave}
      style={storm}
      footer={
        <Button variant={good ? "gold" : "primary"} className="min-h-14 text-2xl" onClick={onLeave}>
          {good ? "Chọn Đạo chủng" : "Về động phủ"}
        </Button>
      }
    >
      {r ? (
        <>
          <Ribbon
            color={color}
            sub={
              good
                ? "Độ kiếp thành công"
                : `Cảnh giới vẫn là ${REALMS[r.realmAfter]?.name ?? "như cũ"}`
            }
          >
            {good ? REALMS[r.realmAfter]?.majorName : "Trượt kiếp"}
          </Ribbon>
          <div
            className="relative grid h-52 shrink-0 place-items-center"
            style={{
              background: `radial-gradient(${good ? "#f3c9696b" : "#c8402f57"}, transparent 62%)`,
            }}
          >
            <span className={`pt-6 ${good ? "" : "brightness-75 grayscale"}`}>
              <WornCharacter character={characterId} look={PLAIN_LOOK} zoom={3} />
            </span>
            {good ? (
              <Fx
                name="confetti"
                zoom={2}
                className="absolute bottom-0 left-1/2 -translate-x-1/2"
              />
            ) : null}
          </div>
          {good ? (
            gains.length > 0 ? (
              <Card className="shrink-0">
                {gains.map(([name, a, b]) => (
                  <Kv key={name} name={name}>
                    {a} <span className="text-jade">→ {b}</span>
                  </Kv>
                ))}
              </Card>
            ) : null
          ) : (
            <>
              <Card className="shrink-0">
                <Kv name="Tu vi">
                  {fmt(outcome?.expBefore ?? 0)}{" "}
                  <span className="text-[#ff8f85]">
                    → {fmt((outcome?.expBefore ?? 0) - r.lostExp)}
                  </span>
                </Kv>
                <Kv name="Tâm ma">
                  {r.heartDemon ? (
                    <span className="text-[#ff8f85]">
                      {BREAKTHROUGH_RULES.heartDemon.damagePct}% sát thương trong{" "}
                      {BREAKTHROUGH_RULES.heartDemon.minutes} phút
                    </span>
                  ) : (
                    <span className="text-jade">đã chặn được</span>
                  )}
                </Kv>
              </Card>
              <Card className="flex shrink-0 flex-col gap-1.5">
                <Section title="Lần sau dễ hơn nếu" />
                {TRIBULATION_PILLS.map((p) => (
                  <p key={p.id} className="m-0 flex items-center gap-2 text-lg leading-tight">
                    <AlchemyIcon code={p.id} />
                    <span>
                      Dùng {p.name}
                      <span className="text-muted"> · {supportShort(p.id, "pham")}</span>
                    </span>
                  </p>
                ))}
              </Card>
            </>
          )}
        </>
      ) : null}
    </FullModal>
  );
}

/** Số đo của sheet pixelfx `lightning-strike`; chỉ chạy đoạn sét đang đánh. */
const FX = { w: 240, h: 264, columns: 11, from: 18, to: 48 };
const STRIKES = 3;
const STRIKE_MS = 700;

function LoiKiep({ characterId }: { characterId: string }) {
  const bolt = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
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
  }, []);
  return (
    <div
      role="status"
      aria-label="Đang độ kiếp"
      className="px-frame relative h-[264px] overflow-hidden bg-[#0a0d14]"
    >
      <span className="absolute bottom-[26px] left-1/2 -translate-x-1/2">
        <WornCharacter character={characterId} look={PLAIN_LOOK} zoom={2} />
      </span>
      <span
        ref={bolt}
        aria-hidden
        className="absolute bottom-0 left-1/2 -translate-x-1/2"
        style={{
          width: FX.w,
          height: FX.h,
          backgroundImage: `url(${assetUrl("fx/lightning-strike.webp")})`,
          backgroundPosition: `${FX.w}px 0`,
        }}
      />
      <span className="absolute inset-x-0 top-2 text-center text-xl text-gold">
        Thiên lôi giáng xuống…
      </span>
    </div>
  );
}
