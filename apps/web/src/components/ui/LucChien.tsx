import {
  type CharacterSheet,
  canBreakthrough,
  characterRow,
  craftableGatePill,
  GAME_DATA,
  type ItemView,
  meridianPoints,
  metaToBuy,
  petsWaiting,
  type SheetSource,
  techniquesToDo,
} from "@tt/shared";
import { Link } from "react-router";
import { bestGear } from "../../api/best-gear.ts";
import type { Player } from "../../api/game.tsx";
import { SOURCE_NAME } from "../../pages/sheet-text.ts";

const vn = (n: number) => n.toLocaleString("vi-VN");

export interface Upgrade {
  readonly source: SheetSource;
  readonly to: string;
  readonly text: string;
}

/** Những chỗ tu sĩ này nâng được ngay, theo thứ tự đáng làm trước. */
export function upgradesFor(player: Player, id: string, items: readonly ItemView[]): Upgrade[] {
  const row = characterRow(player, id);
  const out: Upgrade[] = [];
  if (canBreakthrough(player, row, GAME_DATA))
    out.push({ source: "realm", to: "/", text: "Độ kiếp được" });
  const pill = craftableGatePill(player, row, GAME_DATA);
  if (pill)
    out.push({
      source: "realm",
      to: `/them/luyen-dan?dan=${pill}`,
      text: `Luyện được ${GAME_DATA.recipes.find((r) => r.id === pill)?.name ?? "đan"}`,
    });
  const gear = bestGear(player, id, items).length;
  if (gear > 0) out.push({ source: "gear", to: "/hanh-trang", text: `${gear} món tốt hơn` });
  const t = techniquesToDo(player, row, GAME_DATA);
  const learn = [
    t.empty > 0 ? `${t.empty} ô trống` : "",
    t.learn > 0 ? `${t.learn} bí tịch` : "",
    t.upgrade > 0 ? `${t.upgrade} lên tầng` : "",
    t.breaks > 0 ? `${t.breaks} đột phá` : "",
  ].filter(Boolean);
  if (learn.length > 0)
    out.push({ source: "techniques", to: "/cong-phap", text: learn.join(", ") });
  const points = meridianPoints(id, row.masteryExp, row.meridians, GAME_DATA);
  if (points > 0)
    out.push({ source: "meridians", to: `/tu-si/${id}/kinh-mach`, text: `${points} điểm` });
  const meta = metaToBuy(player, GAME_DATA);
  if (meta > 0) out.push({ source: "meta", to: "/them/linh-mach", text: `${meta} nút` });
  const pets = petsWaiting(player);
  if (pets > 0) out.push({ source: "pets", to: "/them/linh-sung", text: `${pets} việc` });
  return out;
}

/** Màn xem hoặc nâng từng nguồn, khi không có việc cụ thể nào đang chờ. */
const HOME: Partial<Record<SheetSource, (id: string) => string>> = {
  realm: () => "/",
  gear: () => "/hanh-trang",
  techniques: () => "/cong-phap",
  meridians: (id) => `/tu-si/${id}/kinh-mach`,
  meta: () => "/them/linh-mach",
  pets: () => "/them/linh-sung",
};

/** Lực chiến đến từ đâu: mỗi nguồn một dòng, bấm để tới màn nâng nguồn đó. */
export function LucChienTable(props: {
  sheet: CharacterSheet;
  upgrades: readonly Upgrade[];
  characterId: string;
}) {
  const top = Math.max(1, ...props.sheet.sources.map((s) => s.power));
  return (
    <section aria-label="Lực chiến đến từ đâu" className="px-frame flex flex-col bg-panel p-1">
      {props.sheet.sources.map((s) => {
        const todo = props.upgrades.filter((u) => u.source === s.source);
        const to = todo[0]?.to ?? HOME[s.source]?.(props.characterId);
        // Nguồn chưa cộng gì và không nâng được ở đâu thì bỏ dòng.
        if (s.power === 0 && !to) return null;
        const body = (
          <>
            <span className="w-28 shrink-0 text-muted">{SOURCE_NAME[s.source]}</span>
            <span className="px-inset h-2.5 min-w-0 flex-1">
              <span
                className="block h-full bg-gold"
                style={{ width: `${Math.max(0, (s.power / top) * 100)}%` }}
              />
            </span>
            <span className="w-16 shrink-0 text-right">
              {s.power > 0 ? "+" : ""}
              {vn(s.power)}
            </span>
            <span className="w-3 shrink-0 text-right text-muted">{to ? "›" : ""}</span>
            {todo.length > 0 ? (
              <span className="basis-full text-base leading-none text-jade">
                {todo.map((u) => u.text).join(" · ")}
              </span>
            ) : null}
          </>
        );
        const cls =
          "flex min-h-11 flex-wrap content-center items-center gap-x-2 gap-y-1 px-2 py-1.5 text-lg leading-none text-text";
        return to ? (
          <Link key={s.source} to={to} className={`${cls} no-underline`}>
            {body}
          </Link>
        ) : (
          <div key={s.source} className={cls}>
            {body}
          </div>
        );
      })}
    </section>
  );
}

/** Dòng tóm tắt trước trận: lực chiến, chỉ số chính, và nút tới những chỗ còn nâng được. */
export function LucChienBar({
  sheet,
  upgrades,
}: {
  sheet: CharacterSheet;
  upgrades: readonly Upgrade[];
}) {
  return (
    <div className="flex flex-col gap-2">
      <Link
        to="/tu-si"
        className="px-inset flex min-h-11 flex-wrap content-center items-center justify-between gap-x-2 px-2.5 text-lg text-text no-underline"
      >
        <span className="whitespace-nowrap text-gold">Lực chiến {vn(sheet.power)}</span>
        <span className="whitespace-nowrap text-base text-muted">
          Sinh lực {vn(sheet.values.hp)} · Công {vn(Math.round(sheet.values.atk))} ›
        </span>
      </Link>
      {upgrades.length > 0 ? (
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center justify-between px-2.5 text-lg text-jade [&::-webkit-details-marker]:hidden">
            Còn {upgrades.length} chỗ nâng được
            <span aria-hidden className="text-muted in-open:rotate-180">
              ▾
            </span>
          </summary>
          <nav aria-label="Còn nâng được" className="flex flex-wrap gap-1.5">
            {upgrades.map((u) => (
              <Link
                key={u.to}
                to={u.to}
                className="px-frame flex min-h-11 items-center bg-panel-2 px-2.5 text-base leading-none text-jade no-underline"
              >
                {u.source === "realm" ? u.text : `${SOURCE_NAME[u.source]}: ${u.text}`} ›
              </Link>
            ))}
          </nav>
        </details>
      ) : null}
    </div>
  );
}
