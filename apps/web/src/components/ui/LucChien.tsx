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
import type { ReactNode } from "react";
import { Link } from "react-router";
import { bestGear } from "../../api/best-gear.ts";
import type { Player } from "../../api/game.tsx";
import { AlchemyIcon, ItemIcon } from "./SheetIcon.tsx";
import { SOURCE_NAME } from "../../pages/sheet-text.ts";

const vn = (n: number) => n.toLocaleString("vi-VN");

export interface Upgrade {
  readonly source: SheetSource;
  readonly to: string;
  readonly text: string;
  /** Số việc, để hiện huy hiệu. */
  readonly count: number;
}

/** Những chỗ tu sĩ này nâng được ngay, theo thứ tự đáng làm trước. */
export function upgradesFor(player: Player, id: string, items: readonly ItemView[]): Upgrade[] {
  const row = characterRow(player, id);
  const out: Upgrade[] = [];
  if (canBreakthrough(player, row, GAME_DATA))
    out.push({ source: "realm", to: "/#do-kiep", text: "Độ kiếp được", count: 1 });
  const pill = craftableGatePill(player, row, GAME_DATA);
  if (pill)
    out.push({
      source: "realm",
      to: `/them/luyen-dan?dan=${pill}`,
      text: `Luyện được ${GAME_DATA.recipes.find((r) => r.id === pill)?.name ?? "đan"}`,
      count: 1,
    });
  const gear = bestGear(player, id, items).length;
  if (gear > 0)
    out.push({ source: "gear", to: "/hanh-trang", text: `${gear} món tốt hơn`, count: gear });
  const t = techniquesToDo(player, row, GAME_DATA);
  const learn = [
    t.empty > 0 ? `${t.empty} ô trống` : "",
    t.learn > 0 ? `${t.learn} bí tịch` : "",
    t.upgrade > 0 ? `${t.upgrade} lên tầng` : "",
    t.breaks > 0 ? `${t.breaks} đột phá` : "",
  ].filter(Boolean);
  if (learn.length > 0)
    out.push({
      source: "techniques",
      to: "/cong-phap",
      text: learn.join(", "),
      count: t.empty + t.learn + t.upgrade + t.breaks,
    });
  const points = meridianPoints(id, row.masteryExp, row.meridians, GAME_DATA);
  if (points > 0)
    out.push({
      source: "meridians",
      to: `/tu-si/${id}/kinh-mach`,
      text: `${points} điểm chưa dùng`,
      count: points,
    });
  const meta = metaToBuy(player, GAME_DATA);
  if (meta > 0)
    out.push({ source: "meta", to: "/them/linh-mach", text: `${meta} nút nâng được`, count: meta });
  const pets = petsWaiting(player);
  if (pets > 0)
    out.push({ source: "pets", to: "/them/linh-sung", text: `${pets} việc`, count: pets });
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

const ICON: Readonly<Record<SheetSource, ReactNode>> = {
  realm: <AlchemyIcon code="tu-khi-dan" />,
  gear: <ItemIcon item="thiet-kiem" />,
  techniques: <ItemIcon item="cong-phap-lam" />,
  meridians: <ItemIcon item="ngoc-gian" />,
  daoTam: <ItemIcon item="am-duong-boi" />,
  meta: <ItemIcon item="linh-thach-trung" />,
  buffs: <AlchemyIcon code="cuong-luc-dan" />,
  tier: <ItemIcon item="kim-chung" />,
  root: <ItemIcon item="ngu-hanh-ky" />,
  talent: <ItemIcon item="phien-thien-an" />,
  pets: <ItemIcon item="trung-linh-thu" />,
  legendary: <ItemIcon item="xich-tieu-kiem" />,
};
export const sourceIcon = (s: SheetSource): ReactNode => ICON[s];

/** Lực chiến đến từ đâu: mỗi nguồn một dòng, nút Tới dẫn thẳng đến chỗ nâng nguồn đó. */
export function LucChienTable(props: {
  sheet: CharacterSheet;
  upgrades: readonly Upgrade[];
  characterId: string;
}) {
  const top = Math.max(1, ...props.sheet.sources.map((s) => s.power));
  return (
    <section aria-label="Lực chiến đến từ đâu" className="flex flex-col gap-1.5">
      {props.sheet.sources.map((s) => {
        const todo = props.upgrades.filter((u) => u.source === s.source);
        const to = todo[0]?.to ?? HOME[s.source]?.(props.characterId);
        // Nguồn chưa cộng gì và không nâng được ở đâu thì bỏ dòng.
        if (s.power === 0 && !to) return null;
        return (
          <div key={s.source} className="flex min-h-12 items-center gap-2 leading-none">
            {ICON[s.source]}
            <div className="min-w-0 flex-1">
              <p className="m-0 flex items-baseline justify-between gap-2 text-lg leading-none">
                <span className="whitespace-nowrap">{SOURCE_NAME[s.source]}</span>
                <span className="text-gold">
                  {s.power > 0 ? "+" : ""}
                  {vn(s.power)}
                </span>
              </p>
              <span className="px-inset mt-1 block h-2">
                <span
                  className="block h-full bg-gold"
                  style={{ width: `${Math.max(0, (s.power / top) * 100)}%` }}
                />
              </span>
              {todo.length > 0 ? (
                <span className="mt-1 block text-base leading-none text-jade">
                  {todo.map((u) => u.text).join(" · ")}
                </span>
              ) : null}
            </div>
            {to ? (
              <Link
                to={to}
                aria-label={`Tới ${SOURCE_NAME[s.source]}`}
                className={`px-btn grid h-11 w-14 shrink-0 place-items-center pb-1 text-lg no-underline ${
                  todo.length > 0 ? "bg-jade text-jade-ink [--px-c:#8ae6c4]" : "bg-panel text-text"
                }`}
              >
                Tới
              </Link>
            ) : (
              <span className="w-15 shrink-0" />
            )}
          </div>
        );
      })}
    </section>
  );
}
