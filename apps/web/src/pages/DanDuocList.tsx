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
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { useGame, usePlayer } from "../api/game.tsx";
import { backTo } from "../app/back.ts";
import { useSelectedRow } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { Kv, Section, Stepper } from "../components/ui/Kit.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { PagedGrid } from "../components/ui/PagedGrid.tsx";
import { AlchemyIcon } from "../components/ui/SheetIcon.tsx";
import { Shine } from "../components/ui/Shine.tsx";
import { GhepThaoDuoc } from "./GhepThaoDuoc.tsx";
import { TamMa } from "./TamMa.tsx";
import { herbName, pillEffectText, recipeOf, pillShort } from "./pill-text.ts";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const q = (id: string) => QUALITIES.find((x) => x.id === id);

function resultText(r: UsePillResult): string {
  if (r.kind === "cultivation")
    return `Tu vi +${r.cultivationExp.toLocaleString("vi-VN")}${r.atBottleneck ? " (đã chạm bình cảnh)" : ""}. Đan độc ${r.toxicity}.`;
  if (r.kind === "buff") return `Buff có hiệu lực ${r.buff?.runsLeft ?? 0} trận kế tiếp.`;
  if (r.kind === "cleanse") return "Tâm ma đã tan.";
  return `Linh căn mới: ${spiritRootInfo({ elements: r.spiritRoot ?? [] }).name} (${(r.spiritRoot ?? []).map((id) => ELEMENTS.find((e) => e.id === id)?.name).join(", ")}).`;
}

type Pill = { code: string; quality: QualityId };

/** Hai mục Đan dược (dùng đan) và Thảo dược trong Hành trang. */
export function DanDuocList({ show }: { show: "pills" | "herbs" }) {
  const player = usePlayer();
  const me = useSelectedRow(player);
  const [fusing, setFusing] = useState<Pill | null>(null);
  const [using, setUsing] = useState<Pill | null>(null);
  if (!player) return null;

  // Tâm ma có dòng riêng kèm đếm ngược và nút xóa.
  const buffs = player.buffs.filter((b) => b.code !== "tam-ma");
  const pills = player.stacks.filter((s) => pillOf(s.code) && s.qty > 0);
  const herbs = player.stacks.filter(
    (s) => GAME_DATA.herbs.some((h) => h.id === s.code) && s.qty > 0,
  );
  const links = (
    <div className="mt-auto grid shrink-0 grid-cols-2 gap-2 pt-1">
      <LinkButton to="/them/luyen-dan">Luyện đan ›</LinkButton>
      <LinkButton to="/them/linh-sung">Cho linh sủng ăn ›</LinkButton>
    </div>
  );

  if (show === "herbs")
    return (
      <>
        {herbs.length === 0 ? (
          <p className="m-0 text-lg text-muted">Chưa có thảo dược. Đánh trận để nhặt.</p>
        ) : (
          <>
            <PagedGrid
              label="Thảo dược"
              list={herbs}
              cols={3}
              cell={150}
              row={104}
              render={(h) => (
                <button
                  key={`${h.code}-${h.quality}`}
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => setFusing({ code: h.code, quality: h.quality })}
                  className="px-btn relative flex min-w-0 flex-col items-center justify-center gap-0.5 bg-panel px-1 pb-1 text-center leading-none"
                >
                  <span className="relative">
                    <AlchemyIcon code={h.code} zoom={1.5} />
                    <Shine quality={h.quality} seed={h.code} />
                  </span>
                  <span className="text-lg leading-none" style={{ color: q(h.quality)?.color }}>
                    {herbName(h.code)}
                  </span>
                  <span className="text-base leading-none text-muted">
                    {q(h.quality)?.name} <span className="text-gold">×{h.qty}</span>
                  </span>
                </button>
              )}
            />
            <p className="m-0 shrink-0 text-base leading-tight text-muted">
              Chạm một cây để ghép {ALCHEMY_RULES.fuseCount} cây cùng phẩm thành 1 cây phẩm trên.
            </p>
          </>
        )}
        {links}
        {fusing ? (
          <GhepThaoDuoc
            key={fusing.code + fusing.quality}
            {...fusing}
            onClose={() => setFusing(null)}
          />
        ) : null}
      </>
    );

  const kindOf = (code: string) => pillOf(code)?.recipe.effect.kind;
  const forGate = (code: string) => ["breakthrough", "tribulation"].includes(kindOf(code) ?? "");
  const row = (s: (typeof pills)[number]) => {
    const pill = pillOf(s.code);
    if (!pill) return null;
    const r = pill.recipe;
    return (
      <Card
        key={`${s.code}-${s.quality}`}
        className="flex shrink-0 items-center gap-2.5 px-2.5! py-2!"
      >
        <span
          className="px-frame relative grid size-12 shrink-0 place-items-center bg-panel-2"
          style={{ ["--px-c" as string]: q(s.quality)?.color }}
        >
          <AlchemyIcon code={r.id} />
          <Shine quality={s.quality} seed={s.code} />
          <span className="absolute -bottom-0.5 right-0.5 text-base leading-none [text-shadow:1px_1px_#000,-1px_0_#000]">
            ×{s.qty}
          </span>
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <span className="text-xl leading-tight" style={{ color: q(s.quality)?.color }}>
            {r.name}
          </span>
          {pill.pattern ? <span className="text-lg text-gold"> đan văn</span> : null}
          <span className="line-clamp-2 text-base leading-tight">
            {pillShort(r, s.quality, pill.power)}
          </span>
        </div>
        {forGate(s.code) ? (
          <LinkButton to="/#do-kiep">Độ kiếp</LinkButton>
        ) : (
          <Button
            variant="primary"
            className="px-3!"
            onClick={() => setUsing({ code: s.code, quality: s.quality })}
          >
            Dùng
          </Button>
        )}
      </Card>
    );
  };
  const ready = pills.filter((s) => !forGate(s.code));
  const gate = pills.filter((s) => forGate(s.code));
  return (
    <>
      <TamMa characterId={me.id} />
      {buffs.length > 0 ? (
        <p className="m-0 text-lg leading-tight text-jade">
          Đang có hiệu lực:{" "}
          {buffs.map((b) => `${recipeOf(b.code)?.name ?? b.code} (${b.runsLeft} trận)`).join(", ")}
        </p>
      ) : null}
      {pills.length === 0 ? <p className="m-0 text-lg text-muted">Chưa có viên đan nào.</p> : null}
      {ready.length > 0 ? <Section title="Dùng được ngay" /> : null}
      {ready.map(row)}
      {gate.length > 0 ? <Section title="Dành cho độ kiếp" /> : null}
      {gate.map(row)}
      <div className="mt-auto grid shrink-0 pt-1">
        <LinkButton to="/them/luyen-dan">Luyện thêm đan ›</LinkButton>
      </div>
      {using ? (
        <DungDan key={using.code + using.quality} {...using} onClose={() => setUsing(null)} />
      ) : null}
    </>
  );
}

const LinkButton = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link
    to={to}
    state={backTo("/hanh-trang")}
    className="px-btn grid min-h-11 place-items-center whitespace-nowrap bg-panel px-3 pb-1 text-lg leading-none text-text no-underline"
  >
    {children}
  </Link>
);

/** Dùng đan: tu vi đan uống được nhiều viên một lần, đan khác mỗi lần một viên. */
function DungDan({ code, quality, onClose }: Pill & { onClose: () => void }) {
  const player = usePlayer();
  const me = useSelectedRow(player);
  const { act } = useGame();
  const [n, setN] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const pill = pillOf(code);
  if (!player || !pill) return null;
  const have = player.stacks.find((s) => s.code === code && s.quality === quality)?.qty ?? 0;
  const many = pill.recipe.effect.kind === "cultivation";
  const count = many ? Math.max(1, Math.min(n, have)) : 1;
  const limit = ALCHEMY_RULES.toxicity.threshold;

  const use = async () => {
    setBusy(true);
    setMsg(null);
    try {
      let gained = 0;
      let used = 0;
      let last: UsePillResult | null = null;
      while (used < count) {
        last = await act<UsePillResult>("/pills/use", { characterId: me.id, code, quality });
        used++;
        if (last.kind !== "cultivation") break;
        gained += last.cultivationExp;
        // Chạm bình cảnh thì uống thêm chỉ phí đan.
        if (last.atBottleneck) break;
      }
      if (last?.kind === "cultivation" && used > 1)
        setMsg(
          `Uống ${used} viên, tu vi +${gained.toLocaleString("vi-VN")}${last.atBottleneck ? ", đã chạm bình cảnh" : ""}. Đan độc ${last.toxicity}.`,
        );
      else if (last) setMsg(resultText(last));
    } catch (e) {
      setMsg(errText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      title={pill.recipe.name}
      onClose={onClose}
      footer={
        <>
          {msg ? (
            <p role="status" className="m-0 text-center text-lg leading-tight text-gold">
              {msg}
            </p>
          ) : null}
          <Button
            variant="primary"
            className="min-h-14 text-2xl"
            disabled={busy || have === 0}
            onClick={() => void use()}
          >
            {have === 0 ? "Đã hết đan" : many ? `Dùng ${count} viên` : "Dùng"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3 text-lg">
        <div className="flex items-center gap-3">
          <span
            className="px-frame relative grid size-20 shrink-0 place-items-center bg-panel-2"
            style={{ ["--px-c" as string]: q(quality)?.color }}
          >
            <AlchemyIcon code={pill.recipe.id} zoom={2} />
            <Shine quality={quality} seed={code} />
          </span>
          <p className="m-0 leading-tight">
            <span className="block" style={{ color: q(quality)?.color }}>
              {q(quality)?.name} · còn {have}
            </span>
            {pillEffectText(pill.recipe, quality, pill.power)}
          </p>
        </div>
        {many && have > 1 ? (
          <Stepper label="Số viên" value={count} max={have} onChange={setN} />
        ) : null}
        <div className="px-inset px-2.5 py-2">
          <Kv name="Người dùng">{GAME_DATA.characters.find((c) => c.id === me.id)?.name}</Kv>
          {many ? (
            <>
              <Kv name="Tu vi">{me.cultivationExp.toLocaleString("vi-VN")}</Kv>
              <Kv name="Đan độc">
                <span className={player.pillToxicity > limit ? "text-[#ff8f85]" : ""}>
                  {player.pillToxicity}/{limit}
                </span>
              </Kv>
            </>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
