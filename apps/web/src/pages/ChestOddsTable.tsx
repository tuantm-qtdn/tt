import {
  type Chest,
  chestEntries,
  type ChestEntry,
  chestOdds,
  GAME_DATA,
  GEAR_SLOTS,
  knownRecipes,
  PETS,
  QUALITIES,
  RECIPE_DROP,
  RUN_REWARDS,
  stackName,
  TECHNIQUE_KINDS,
  unknownRecipes,
  type Zone,
} from "@tt/shared";
import type { ReactNode } from "react";
import { ElementTag } from "../components/ui/Affinity.tsx";
import { AlchemyIcon, ItemIcon, PetIcon, TechniqueIcon } from "../components/ui/SheetIcon.tsx";

/** Hai số lẻ vì Thần phẩm và quyển mạnh chỉ quanh 0,1%. */
export const oddsText = (chance: number): string =>
  chance > 0 && chance < 0.0001
    ? "<0,01%"
    : `${(chance * 100).toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%`;

const UNIT: Record<Chest["id"], string> = {
  duoc: "cây",
  "bi-tich": "cuốn",
  "trang-bi": "món",
  "linh-thu": "trứng",
};
const KINDS: Record<Chest["id"], string> = {
  duoc: "Ra cây gì",
  "bi-tich": "Ra cuốn gì",
  "trang-bi": "Ra món gì",
  "linh-thu": "Trứng nở ra",
};

/** Danh sách ngắn thì mở sẵn các nhóm, dài thì gập để khỏi cuộn mãi. */
const OPEN_UP_TO = 12;

const view = (chest: Chest, id: string): { name: string; icon: ReactNode } => {
  if (chest.id === "duoc") return { name: stackName(id), icon: <AlchemyIcon code={id} /> };
  if (chest.id === "linh-thu")
    return { name: PETS.find((p) => p.id === id)?.name ?? id, icon: <PetIcon pet={id} /> };
  if (chest.id === "bi-tich")
    return {
      name: GAME_DATA.techniques.find((t) => t.id === id)?.name ?? id,
      icon: <TechniqueIcon technique={id} />,
    };
  return {
    name: GAME_DATA.gearTemplates.find((t) => t.id === id)?.name ?? id,
    icon: <ItemIcon item={id} />,
  };
};

const sum = (list: readonly ChestEntry[]) => list.reduce((s, e) => s + e.chance, 0);

/** Bảng tỉ lệ của một loại rương. Mọi số tính từ chính dữ liệu server dùng để rút đồ. */
export function ChestOddsTable({
  chest,
  zone,
  recipes,
}: {
  chest: Chest;
  zone: Zone;
  /** Đan phương người chơi đã tìm được. */
  recipes: readonly string[];
}) {
  const entries = chestEntries(chest, zone).sort((a, b) => b.chance - a.chance);
  const groups = [
    ...GAME_DATA.gearSets.map((s) => ({ id: s.id, name: `Bộ ${s.name}` })),
    ...TECHNIQUE_KINDS,
    ...GEAR_SLOTS,
  ]
    .map((g) => ({ ...g, list: entries.filter((e) => e.group === g.id) }))
    .filter((g) => g.list.length > 0);
  const withElement = chestOdds(chest, zone).reduce(
    (sum, o) => sum + o.chance * RUN_REWARDS.gear.elementChance[o.quality],
    0,
  );
  const missing = unknownRecipes(knownRecipes(recipes), zone.tier);

  return (
    <div className="flex flex-col gap-4 text-lg">
      <p className="m-0 text-muted">
        Tỉ lệ cho mỗi {UNIT[chest.id]}, theo {zone.name}. Cơ duyên không ảnh hưởng.
      </p>

      <section>
        <h3 className="m-0 text-xl font-normal text-gold">Ra phẩm gì</h3>
        <ul className="m-0 flex list-none flex-col p-0">
          {chestOdds(chest, zone).map((o) => {
            const q = QUALITIES.find((x) => x.id === o.quality);
            return (
              <li key={o.quality} className="flex justify-between">
                <span style={{ color: q?.color }}>{q?.name}</span>
                <span>{oddsText(o.chance)}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="m-0 text-xl font-normal text-gold">{KINDS[chest.id]}</h3>
        {groups.length === 0 ? (
          <Entries chest={chest} list={entries} />
        ) : (
          groups.map((g) => (
            <details
              key={g.id}
              open={entries.length <= OPEN_UP_TO}
              className="px-frame bg-panel-2 px-2"
            >
              <summary className="min-h-11 cursor-pointer content-center">
                <span className="inline-flex w-[calc(100%-1.5em)] justify-between align-middle">
                  <span>
                    {g.name} <span className="text-muted">({g.list.length})</span>
                  </span>
                  <span>{oddsText(sum(g.list))}</span>
                </span>
              </summary>
              <Entries chest={chest} list={g.list} />
            </details>
          ))
        )}
      </section>

      {chest.id === "trang-bi" ? (
        <section>
          <h3 className="m-0 text-xl font-normal text-gold">Đồ có hệ</h3>
          <p className="m-0">
            {oddsText(withElement)} ra món mang một hệ ngũ hành, phẩm càng cao càng dễ có.
            {zone.element ? (
              <>
                {" "}
                {oddsText(RUN_REWARDS.gear.zoneElementShare)} trong số đó là hệ{" "}
                <ElementTag id={zone.element} />.
              </>
            ) : null}
          </p>
        </section>
      ) : null}

      {chest.id === "duoc" ? (
        <section>
          <h3 className="m-0 text-xl font-normal text-gold">Đan phương kèm theo</h3>
          {missing.length > 0 ? (
            <p className="m-0">
              Mỗi rương có {oddsText(RECIPE_DROP.chest)} ra thêm một trong {missing.length} đan
              phương chưa biết: {missing.map(stackName).join(", ")}.
            </p>
          ) : (
            <p className="m-0 text-muted">Bạn đã biết hết đan phương có ở giới này.</p>
          )}
        </section>
      ) : null}
    </div>
  );
}

function Entries({ chest, list }: { chest: Chest; list: readonly ChestEntry[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0 pb-2">
      {list.map((e) => {
        const { name, icon } = view(chest, e.id);
        return (
          <li key={e.id} className="flex items-center gap-2">
            {icon}
            <span className="min-w-0 flex-1">{name}</span>
            <span>{oddsText(e.chance)}</span>
          </li>
        );
      })}
    </ul>
  );
}
