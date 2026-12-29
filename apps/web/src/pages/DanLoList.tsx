import {
  ELEMENTS,
  type Furnace,
  FURNACE_RULES,
  furnaceMatches,
  FURNACES,
  furnaceBonus,
  furnaceCost,
  furnaceSource,
  QUALITIES,
} from "@tt/shared";
import type { Recipe } from "@tt/shared";
import { useState } from "react";
import { useGame, usePlayer } from "../api/game.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Kv, Price, Section } from "../components/ui/Kit.tsx";
import { homeStyle } from "../components/ui/Screen.tsx";
import { AlchemyIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const vn = (n: number) => n.toLocaleString("vi-VN");
export const furnaceColor = (tier: number) => QUALITIES[tier - 1]?.color;
/** Phần trăm, giữ một số lẻ vì mỗi cấp lô chỉ thêm 0,5% cơ hội lên phẩm. */
export const pctFine = (v: number) => `${vn(Math.round(v * 1000) / 10)}%`;

/** Hệ của lô, và đang hợp với đan phương hay không. */
export function FurnaceElement({
  furnace,
  recipe,
}: {
  furnace: Furnace;
  recipe?: Recipe | undefined;
}) {
  const e = ELEMENTS.find((x) => x.id === furnace.element);
  if (!e) return <span className="block text-base text-muted">Không lệch hệ nào</span>;
  const match = recipe !== undefined && furnaceMatches(furnace, recipe);
  return (
    <span className="block text-base" style={{ color: e.color }}>
      <SmallIcon icon={`he-${e.id}`} /> Hệ {e.name}
      {match ? <span className="text-gold"> · hợp đan phương này</span> : null}
    </span>
  );
}

/**
 * Mọi đan lô: bấm một lô để xem. Lô đang có thì chọn dùng và nâng cấp, lô chưa có thì ghi chỗ rơi. Có `recipe` thì chỉ số
 * tính cả phần cùng hệ với đan phương đó.
 */
export function DanLoList({ recipe }: { recipe?: Recipe | undefined }) {
  const player = usePlayer();
  const { act } = useGame();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  if (!player) return null;
  const wallet = player.currencies;
  const f =
    FURNACES.find((x) => x.id === (picked ?? player.furnaces.find((y) => y.active)?.id)) ??
    FURNACES[0];
  if (!f) return null;
  const own = player.furnaces.find((x) => x.id === f.id);
  const cost = own ? furnaceCost(f, own.level) : null;
  const canPay =
    cost !== null &&
    (wallet["linh-thach"] ?? 0) >= cost.linhThach &&
    (wallet["tinh-thiet"] ?? 0) >= cost.tinhThiet;

  const run = (path: string, done: string) => {
    setBusy(true);
    setMsg(null);
    act(path)
      .then(() => {
        setMsg(done);
      })
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };

  const now = furnaceBonus(f.id, own?.level ?? 1, recipe);
  const next = own && cost ? furnaceBonus(f.id, own.level + 1, recipe) : null;
  const delta = (a: number, b: number | undefined) => (
    <>
      +{pctFine(a)}
      {b === undefined ? null : <span className="text-jade"> → +{pctFine(b)}</span>}
    </>
  );
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5 text-lg">
      <section
        aria-label={f.name}
        className="px-frame relative h-[170px] shrink-0 overflow-hidden"
        style={{
          ...homeStyle("hoa-phap-tu", 3, "11172273"),
          ["--px-c" as string]: own ? furnaceColor(f.tier) : undefined,
        }}
      >
        <span
          className={`absolute inset-x-0 top-1 grid place-items-center ${own ? "" : "brightness-[.35] grayscale"}`}
        >
          <AlchemyIcon code={f.id} zoom={3} />
        </span>
        <p className="absolute inset-x-0 bottom-0 m-0 bg-[#111722d1] px-2 pb-1.5 pt-1 text-center leading-tight">
          <span
            className="block text-2xl leading-none"
            style={own ? { color: furnaceColor(f.tier) } : undefined}
          >
            {f.name}
          </span>
          <span className="text-base text-muted">
            {own ? `cấp ${own.level}/${FURNACE_RULES.maxLevel}` : "chưa có"}
          </span>
          <FurnaceElement furnace={f} recipe={recipe} />
        </p>
      </section>
      <div className="px-inset shrink-0 px-2.5 py-2">
        <Kv name="Thành công">{delta(now.chance, next?.chance)}</Kv>
        <Kv name="Lên phẩm">{delta(now.qualityUp, next?.qualityUp)}</Kv>
        <Kv name="Đan cùng hệ với lô">
          +{pctFine(FURNACE_RULES.match.chance)} thành, +{pctFine(FURNACE_RULES.match.qualityUp)}{" "}
          phẩm
        </Kv>
        {own ? null : <Kv name="Cách có">{furnaceSource(f)}</Kv>}
      </div>
      <Section title={`Đan lô ${player.furnaces.length}/${FURNACES.length}`} />
      <div role="group" aria-label="Chọn đan lô" className="grid shrink-0 grid-cols-4 gap-2">
        {FURNACES.map((x) => {
          const has = player.furnaces.find((y) => y.id === x.id);
          return (
            <button
              key={x.id}
              type="button"
              aria-label={`${x.name}${has ? (has.active ? ", đang dùng" : "") : ", chưa có"}`}
              aria-pressed={x.id === f.id}
              onClick={() => {
                setPicked(x.id);
                setMsg(null);
              }}
              className={`px-btn flex h-[84px] min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 pb-1 text-base leading-none ${
                x.id === f.id ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel"
              }`}
            >
              <span className={has ? "" : "brightness-[.35] grayscale"}>
                <AlchemyIcon code={x.id} zoom={1.5} />
              </span>
              <span className={has?.active ? "text-gold" : has ? "text-jade" : "text-muted"}>
                {has?.active ? "đang dùng" : has ? `cấp ${has.level}` : "chưa có"}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-auto flex shrink-0 flex-col gap-2">
        {msg ? (
          <p role="status" className="m-0 text-center leading-tight text-gold">
            {msg}
          </p>
        ) : null}
        {own ? (
          <div className="grid grid-cols-[1fr_1.4fr] gap-2">
            <Button
              variant={own.active ? "secondary" : "primary"}
              className="min-h-14 px-1!"
              disabled={busy || own.active}
              onClick={() => run(`/furnaces/${f.id}/use`, `Đang dùng ${f.name}.`)}
            >
              {own.active ? "Đang dùng" : "Dùng lô này"}
            </Button>
            <Button
              variant="gold"
              className="min-h-14 px-1! text-2xl"
              aria-label={
                cost
                  ? `Nâng ${f.name}: ${cost.linhThach} linh thạch, ${cost.tinhThiet} tinh thiết`
                  : `${f.name} đã tối đa`
              }
              disabled={busy || !canPay}
              sub={
                cost ? (
                  <Price
                    cost={{ "linh-thach": cost.linhThach, "tinh-thiet": cost.tinhThiet }}
                    have={wallet}
                  />
                ) : undefined
              }
              onClick={() =>
                run(`/furnaces/${f.id}/upgrade`, `${f.name} lên cấp ${own.level + 1}.`)
              }
            >
              {cost ? `Nâng lên cấp ${own.level + 1}` : "Đã tối đa"}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
