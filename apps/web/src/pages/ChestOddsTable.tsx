import {
  type Chest,
  chestEntries,
  type ChestEntry,
  chestOdds,
  dropLevelRange,
  GAME_DATA,
  GEAR_SLOTS,
  knownRecipes,
  PETS,
  QUALITIES,
  RECIPE_DROP,
  RUN_REWARDS,
  setOfZone,
  stackName,
  TECHNIQUE_KINDS,
  unknownRecipes,
  type Zone,
} from "@tt/shared";
import { type ReactNode, useState } from "react";
import { ElementTag } from "../components/ui/Affinity.tsx";
import { Arrow } from "../components/ui/Arrow.tsx";
import { PagedGrid } from "../components/ui/PagedGrid.tsx";
import { Segmented } from "../components/ui/Segmented.tsx";
import { AlchemyIcon, ItemIcon, PetIcon, TechniqueIcon } from "../components/ui/SheetIcon.tsx";

/** Hai số lẻ vì Thần phẩm và quyển mạnh chỉ quanh 0,1%. */
export const oddsText = (chance: number): string =>
  chance > 0 && chance < 0.0001
    ? "<0,01%"
    : `${(chance * 100).toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%`;

/** Rương này ra thứ gì, tính bằng gì. */
export const UNIT: Record<Chest["id"], string> = {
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

type Tab = "pham" | "ra-gi" | "them";

/**
 * Bảng tỉ lệ của một loại rương, chia tab và trang cho vừa một màn. Mọi số tính từ chính dữ liệu
 * server dùng để rút đồ.
 */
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
  const [tab, setTab] = useState<Tab>("pham");
  const entries = chestEntries(chest, zone).sort((a, b) => b.chance - a.chance);
  const levels = dropLevelRange(zone.tier);
  const more = chest.id === "trang-bi" ? "Đồ có hệ" : chest.id === "duoc" ? "Đan phương" : null;
  return (
    <div className="flex flex-col gap-3 text-lg">
      <p className="m-0 leading-tight">
        {chest.desc}
        {chest.id === "trang-bi"
          ? ` Cấp đồ ngẫu nhiên ${levels.min}-${levels.max}, có thể ra món bộ ${setOfZone(zone.id, GAME_DATA)?.name}.`
          : ""}{" "}
        <span className="text-muted">
          Tỉ lệ cho mỗi {UNIT[chest.id]}, theo {zone.name}. Cơ duyên không ảnh hưởng.
        </span>
      </p>
      <Segmented<Tab>
        label="Bảng tỉ lệ"
        options={[
          ["pham", "Ra phẩm gì"],
          ["ra-gi", KINDS[chest.id]],
          ...(more ? ([["them", more]] as const) : []),
        ]}
        value={tab}
        onChange={setTab}
      />
      <div className="flex h-[min(44dvh,372px)] flex-col gap-2">
        {tab === "pham" ? (
          <ul className="m-0 flex list-none flex-col p-0">
            {chestOdds(chest, zone).map((o) => {
              const q = QUALITIES.find((x) => x.id === o.quality);
              return (
                <li key={o.quality} className="flex min-h-8 items-center justify-between">
                  <span style={{ color: q?.color }}>{q?.name}</span>
                  <span>{oddsText(o.chance)}</span>
                </li>
              );
            })}
          </ul>
        ) : tab === "ra-gi" ? (
          <EntryPages chest={chest} entries={entries} />
        ) : (
          <More chest={chest} zone={zone} recipes={recipes} />
        )}
      </div>
    </div>
  );
}

/** Từng món rương có thể ra; rương nhiều nhóm thì ‹ › sang nhóm khác. */
function EntryPages({ chest, entries }: { chest: Chest; entries: readonly ChestEntry[] }) {
  const [at, setAt] = useState(0);
  const groups = [
    ...GAME_DATA.gearSets.map((s) => ({ id: s.id, name: `Bộ ${s.name}` })),
    ...TECHNIQUE_KINDS,
    ...GEAR_SLOTS,
  ]
    .map((g) => ({ ...g, list: entries.filter((e) => e.group === g.id) }))
    .filter((g) => g.list.length > 0);
  const group = groups[at];
  const list = group?.list ?? entries;
  return (
    <>
      {group ? (
        <div className="flex shrink-0 items-center gap-2">
          <Arrow
            dir={-1}
            label="Nhóm trước"
            onClick={() => setAt((at + groups.length - 1) % groups.length)}
          />
          <p className="m-0 flex-1 text-center leading-tight">
            <span className="text-gold">{group.name}</span>
            <span className="block text-base text-muted">
              {group.list.length} loại, tổng {oddsText(sum(group.list))}
            </span>
          </p>
          <Arrow dir={1} label="Nhóm sau" onClick={() => setAt((at + 1) % groups.length)} />
        </div>
      ) : null}
      <PagedGrid
        key={at}
        label={KINDS[chest.id]}
        list={list}
        cols={1}
        row={34}
        render={(e) => {
          const { name, icon } = view(chest, e.id);
          return (
            <div key={e.id} className="flex items-center gap-2 leading-none">
              {icon}
              <span className="min-w-0 flex-1 truncate">{name}</span>
              <span>{oddsText(e.chance)}</span>
            </div>
          );
        }}
      />
    </>
  );
}

/** Phần riêng của rương trang bị (đồ có hệ) và rương dược (đan phương). */
function More({ chest, zone, recipes }: { chest: Chest; zone: Zone; recipes: readonly string[] }) {
  if (chest.id === "trang-bi") {
    const withElement = chestOdds(chest, zone).reduce(
      (sum, o) => sum + o.chance * RUN_REWARDS.gear.elementChance[o.quality],
      0,
    );
    return (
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
    );
  }
  const missing = unknownRecipes(knownRecipes(recipes), zone.tier);
  return missing.length > 0 ? (
    <p className="m-0">
      Mỗi rương có {oddsText(RECIPE_DROP.chest)} ra thêm một trong {missing.length} đan phương chưa
      biết: {missing.map(stackName).join(", ")}.
    </p>
  ) : (
    <p className="m-0 text-muted">Bạn đã biết hết đan phương có ở giới này.</p>
  );
}
