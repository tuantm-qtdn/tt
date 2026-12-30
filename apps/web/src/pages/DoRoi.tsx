import {
  combatElement,
  gearWith,
  GAME_DATA,
  type ItemView,
  PET_EGG,
  pillOf,
  powerWith,
  QUALITIES,
  type QualityId,
  type RunOutcome,
  scrollTechnique,
  setOf,
  sparePet,
  stackName,
} from "@tt/shared";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { bestGear } from "../api/best-gear.ts";
import { usePlayer } from "../api/game.tsx";
import { clearInventory, useInventory } from "../api/inventory.ts";
import { selectCharacter } from "../app/selected-character.ts";
import { ElementTag } from "../components/ui/Affinity.tsx";
import { ItemFace } from "../components/ui/ItemCell.tsx";
import { Section } from "../components/ui/Kit.tsx";
import { PixelIcon } from "../components/ui/PixelIcon.tsx";
import { AlchemyIcon, PetIcon, TechniqueIcon } from "../components/ui/SheetIcon.tsx";
import { Shine } from "../components/ui/Shine.tsx";
import { rareColor, skillOf, techniqueDef } from "./cong-phap-text.ts";
import { BookFrame } from "./CongPhapParts.tsx";
import { fmtStat } from "./HanhTrangPage.tsx";

type Stack = RunOutcome["stacks"][number];

const quality = (id: QualityId) => QUALITIES.find((q) => q.id === id);
const tier = (id: QualityId) => quality(id)?.tier ?? 0;
const gearName = (i: ItemView) =>
  GAME_DATA.gearTemplates.find((t) => t.id === i.templateId)?.name ?? i.templateId;
const statText = (i: ItemView) =>
  [...i.main, ...i.affixes].map((s) => fmtStat(s.stat, s.value)).join(" · ");

/** Không dùng Map.groupBy: iPhone trước iOS 17.4 không có. */
function groupBy<T>(list: readonly T[], keyOf: (x: T) => string): T[][] {
  const groups = new Map<string, T[]>();
  for (const x of list) {
    const key = keyOf(x);
    const group = groups.get(key);
    if (group) group.push(x);
    else groups.set(key, [x]);
  }
  return [...groups.values()];
}

/** Gộp món cùng mẫu, cùng phẩm, cùng hệ vào một ô; phẩm cao xếp trước. */
export const groupGear = (items: readonly ItemView[]): ItemView[][] =>
  groupBy(
    [...items].sort((a, b) => tier(b.quality) - tier(a.quality)),
    (i) => `${i.templateId}/${i.quality}/${i.element ?? ""}`,
  );

interface Cell {
  key: string;
  /** Tên đọc cho trình đọc màn hình. */
  label: string;
  qty: number;
  better?: boolean;
  face: ReactNode;
  detail: ReactNode;
}

/** Lưới ô vuông có số lượng; chạm một ô thì hiện chi tiết ngay dưới lưới, chạm lần nữa thì đóng. */
function LootGrid({ title, cells }: { title: string; cells: readonly Cell[] }) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const open = cells.find((c) => c.key === openKey);
  return (
    <section aria-label={title}>
      <Section title={title}>
        <span className="text-base text-muted">{cells.reduce((sum, c) => sum + c.qty, 0)} món</span>
      </Section>
      <div className="mt-1.5 grid grid-cols-[repeat(auto-fill,minmax(58px,1fr))] gap-1.5">
        {cells.map((c) => (
          <button
            key={c.key}
            type="button"
            aria-label={`${c.label}, ${c.qty} món${c.better ? ", tốt hơn đồ đang mặc" : ""}`}
            aria-expanded={c.key === openKey}
            onClick={() => setOpenKey(c.key === openKey ? null : c.key)}
            className={`relative pr-1 ${c.key === openKey ? "outline-2 outline-offset-2 outline-gold" : ""}`}
          >
            {c.face}
            <span className="absolute bottom-0 right-0 flex items-center">
              {c.better ? (
                <span className="text-jade">
                  <PixelIcon name="up" size={16} />
                </span>
              ) : null}
              {c.qty > 1 ? (
                <span className="bg-ink/85 px-0.5 text-lg leading-[18px] text-gold">×{c.qty}</span>
              ) : null}
            </span>
          </button>
        ))}
      </div>
      {open ? <div className="px-inset mt-2 p-2 text-lg leading-tight">{open.detail}</div> : null}
    </section>
  );
}

/** Trang bị rơi trong trận; mũi tên là món mặc vào thì tu sĩ vừa đánh mạnh hơn. */
export function GearLoot({
  items,
  characterId,
}: {
  items: readonly ItemView[];
  characterId: string;
}) {
  const player = usePlayer();
  const { items: bag } = useInventory();
  // "Chơi lại ngay" không qua khung chính, nên phải tự bỏ túi cũ để trận sau tải túi mới.
  useEffect(() => clearInventory, []);
  const better = useMemo(() => {
    if (!player || !bag) return new Set<string>();
    const worn = bag.filter((i) => i.equippedBy === characterId);
    const now = powerWith(player, characterId, worn, GAME_DATA);
    const picks = new Set(bestGear(player, characterId, bag).map((i) => i.id));
    return new Set(
      items
        .filter(
          (i) =>
            picks.has(i.id) || powerWith(player, characterId, gearWith(worn, i), GAME_DATA) > now,
        )
        .map((i) => i.id),
    );
  }, [player, bag, items, characterId]);

  const cells = groupGear(items).flatMap((group): Cell[] => {
    const [first] = group;
    if (!first) return [];
    const q = quality(first.quality);
    const set = setOf(first.templateId, GAME_DATA);
    return [
      {
        key: first.id,
        label: `${gearName(first)}, ${q?.name}`,
        qty: group.length,
        better: group.some((i) => better.has(i.id)),
        face: <ItemFace item={first} />,
        detail: (
          <>
            <span style={{ color: q?.color }}>{gearName(first)}</span>
            <span className="block text-base text-muted">
              {q?.name}
              {set ? ` · bộ ${set.name}` : ""}
              {first.element ? (
                <>
                  {" · "}
                  <ElementTag id={first.element} />
                </>
              ) : null}
            </span>
            {/* Món cùng ô vẫn có thể khác dòng chỉ số, nên mỗi kiểu một dòng riêng. */}
            {groupBy(group, statText).map((same) => {
              const pick = same.find((i) => better.has(i.id)) ?? same[0];
              if (!pick) return null;
              return (
                <Link
                  key={pick.id}
                  to={`/hanh-trang?mon=${pick.id}`}
                  onClick={() => selectCharacter(characterId)}
                  className="mt-1.5 flex min-h-11 items-center justify-between gap-2 border-0 border-t-2 border-solid border-line pt-1.5 text-text no-underline"
                >
                  <span className="min-w-0">
                    {statText(pick)}
                    {same.length > 1 ? <span className="text-gold"> ×{same.length}</span> : null}
                    {better.has(pick.id) ? (
                      <span className="block text-base text-jade">Tốt hơn đồ đang mặc</span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-gold">Xem ›</span>
                </Link>
              );
            })}
          </>
        ),
      },
    ];
  });
  return <LootGrid title="Trang bị" cells={cells} />;
}

function StackIcon({ code }: { code: string }) {
  const technique = scrollTechnique(code);
  if (technique) return <TechniqueIcon technique={technique} />;
  const pet = code === PET_EGG ? PET_EGG : sparePet(code)?.id;
  if (pet) return <PetIcon pet={pet} />;
  return <AlchemyIcon code={pillOf(code)?.recipe.id ?? code} />;
}

/** Màn lộ bí tịch vô cùng hiếm, đứng trước mọi đồ khác để nhặt được là biết ngay. */
export function RareFinds({ stacks }: { stacks: readonly Stack[] }) {
  return stacks.map((s) => {
    const t = techniqueDef(scrollTechnique(s.code) ?? "");
    const color = t && rareColor(t.id);
    if (!t || !color) return null;
    const q = quality(s.quality);
    return (
      <section
        key={`${s.code}-${s.quality}`}
        aria-label={`Bí tịch vô cùng hiếm: ${t.name}`}
        className="px-frame relative overflow-hidden bg-ink px-3 py-5 text-center"
        style={{ ["--px-c" as string]: color, ["--hiem-c" as string]: color }}
      >
        <span aria-hidden className="hiem-tia" />
        <span aria-hidden className="hiem-loe" />
        <div className="relative flex flex-col items-center gap-2">
          <span className="text-lg leading-none" style={{ color }}>
            Bí tịch vô cùng hiếm
          </span>
          <span className="hiem-roi my-2 inline-block">
            <BookFrame id={t.id} quality={s.quality} zoom={2} />
          </span>
          <span className="text-2xl leading-none" style={{ color }}>
            {t.name}
          </span>
          <span className="text-base leading-tight">
            <ElementTag id={combatElement(t)} /> ·{" "}
            <span style={{ color: q?.color }}>{q?.name}</span>
          </span>
          <span className="text-base leading-tight">{skillOf(t)?.desc}</span>
          <Link to="/cong-phap" className="min-h-11 content-center text-lg text-gold">
            Tới Công pháp để học ›
          </Link>
        </div>
      </section>
    );
  });
}

/** Thảo dược, đan, trứng, bí tịch nhận sau trận. */
export function StackLoot({ stacks }: { stacks: readonly Stack[] }) {
  const cells = [...stacks]
    .sort((a, b) => tier(b.quality) - tier(a.quality))
    .map((s): Cell => {
      const q = quality(s.quality);
      const rare = rareColor(scrollTechnique(s.code) ?? "");
      return {
        key: `${s.code}-${s.quality}`,
        label: `${stackName(s.code)}, ${q?.name}`,
        qty: s.qty,
        face: (
          <span
            className={`px-frame relative grid aspect-square w-full place-items-center ${
              rare ? "khung-hiem" : ""
            }`}
            style={{
              ["--px-c" as string]: q?.color,
              ["--hiem-c" as string]: rare,
              backgroundColor: `color-mix(in srgb, ${q?.color} 16%, var(--color-panel-2))`,
            }}
          >
            <StackIcon code={s.code} />
            <Shine quality={s.quality} seed={s.code} />
          </span>
        ),
        detail: (
          <>
            <span style={{ color: q?.color }}>{stackName(s.code)}</span> ×{s.qty}
            <span className="block text-base text-muted">{q?.name}</span>
          </>
        ),
      };
    });
  return <LootGrid title="Nguyên liệu" cells={cells} />;
}
