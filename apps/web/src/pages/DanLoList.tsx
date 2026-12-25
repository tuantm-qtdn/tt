import {
  ELEMENTS,
  type Furnace,
  FURNACE_RULES,
  furnaceMatches,
  type FurnaceBonus,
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
import { PixelIcon } from "../components/ui/PixelIcon.tsx";
import { AlchemyIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const vn = (n: number) => n.toLocaleString("vi-VN");
export const furnaceColor = (tier: number) => QUALITIES[tier - 1]?.color;
/** Phần trăm, giữ một số lẻ vì mỗi cấp lô chỉ thêm 0,5% cơ hội lên phẩm. */
export const pctFine = (v: number) => `${vn(Math.round(v * 1000) / 10)}%`;

export const furnaceText = (b: FurnaceBonus) =>
  b.chance === 0 && b.qualityUp === 0
    ? "Chưa cộng gì"
    : `Thành công +${pctFine(b.chance)}, lên phẩm +${pctFine(b.qualityUp)}`;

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

  return (
    <div className="flex flex-col gap-2 text-lg">
      <p className="m-0 flex gap-4 leading-none">
        <span>
          <SmallIcon icon="linh-thach" label="Linh thạch" /> {vn(wallet["linh-thach"] ?? 0)}
        </span>
        <span>
          <SmallIcon icon="tinh-thiet" label="Tinh thiết" /> {vn(wallet["tinh-thiet"] ?? 0)}
        </span>
      </p>
      <div role="group" aria-label="Chọn đan lô" className="grid grid-cols-7 gap-1.5">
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
              className={`px-frame relative grid h-12 min-w-0 place-items-center ${
                x.id === f.id ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel-2"
              }`}
            >
              <span className={has ? "" : "brightness-[.35] grayscale"}>
                <AlchemyIcon code={x.id} />
              </span>
              {has?.active ? (
                <span className="absolute bottom-0 right-0 bg-ink p-0.5 text-jade">
                  <PixelIcon name="check" size={12} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <section
        aria-label={f.name}
        className="px-frame flex min-h-[176px] flex-col justify-between gap-2 bg-panel-2 p-2"
        style={own ? { ["--px-c" as string]: furnaceColor(f.tier) } : undefined}
      >
        <div className="flex items-center gap-3">
          <span className={own ? "" : "brightness-[.35] grayscale"}>
            <AlchemyIcon code={f.id} zoom={1.5} />
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <span style={own ? { color: furnaceColor(f.tier) } : undefined}>{f.name}</span>
            {own ? (
              <span className="text-muted">
                {" "}
                · cấp {own.level}/{FURNACE_RULES.maxLevel}
              </span>
            ) : null}
            <FurnaceElement furnace={f} recipe={recipe} />
            <span className="block text-base">
              {furnaceText(furnaceBonus(f.id, own?.level ?? 1, recipe))}
            </span>
            {own && cost ? (
              <span className="block text-base text-jade">
                Cấp {own.level + 1}: {furnaceText(furnaceBonus(f.id, own.level + 1, recipe))}
              </span>
            ) : null}
            {own ? null : <span className="block text-base text-muted">{furnaceSource(f)}</span>}
          </div>
        </div>
        {own ? (
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant={own.active ? "secondary" : "primary"}
              className="px-1! text-lg"
              disabled={busy || own.active}
              onClick={() => run(`/furnaces/${f.id}/use`, `Đang dùng ${f.name}.`)}
            >
              {own.active ? "Đang dùng" : "Dùng lô này"}
            </Button>
            <Button
              variant="gold"
              className="whitespace-nowrap px-1! text-lg"
              aria-label={
                cost
                  ? `Nâng ${f.name}: ${cost.linhThach} linh thạch, ${cost.tinhThiet} tinh thiết`
                  : `${f.name} đã tối đa`
              }
              disabled={busy || !canPay}
              onClick={() =>
                run(`/furnaces/${f.id}/upgrade`, `${f.name} lên cấp ${own.level + 1}.`)
              }
            >
              {cost ? (
                <>
                  Nâng <SmallIcon icon="linh-thach" />
                  {vn(cost.linhThach)} <SmallIcon icon="tinh-thiet" />
                  {vn(cost.tinhThiet)}
                </>
              ) : (
                "Tối đa"
              )}
            </Button>
          </div>
        ) : null}
      </section>
      <p role="status" className="m-0 min-h-6 text-gold">
        {msg}
      </p>
      <p className="m-0 text-base text-muted">
        Đan phương có thảo dược cùng hệ với lô: thêm {pctFine(FURNACE_RULES.match.chance)} thành
        công, {pctFine(FURNACE_RULES.match.qualityUp)} lên phẩm.
      </p>
    </div>
  );
}
