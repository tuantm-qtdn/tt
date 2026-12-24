import { type Fusion, GAME_DATA, makeCatalog, maxLevelOf } from "@tt/shared";
import { SkillIcon } from "../components/ui/SheetIcon.tsx";
import type { HudSnapshot } from "../game/bridge.ts";

const cat = makeCatalog(GAME_DATA);
const defOf = (id: string) => cat.actives.get(id) ?? cat.passives.get(id);
const nameOf = (id: string) => defOf(id)?.name ?? id;

type Owned = Pick<HudSnapshot, "actives" | "passives">;

/** Công thức còn thiếu gì với những thứ đang cầm. `rank` nhỏ là gần xong hơn. */
export function recipeStatus(f: Fusion, own: Owned): { rank: number; text: string } {
  if (own.actives.some((s) => s.id === f.result)) return { rank: 3, text: "Đã hợp kích" };
  const level = own.actives.find((s) => s.id === f.skill)?.level;
  const passive = own.passives.some((s) => s.id === f.passive);
  const base = cat.actives.get(f.skill);
  const max = base ? maxLevelOf(base) : 0;
  if (level === undefined && !passive) return { rank: 4, text: "Chưa có cả hai" };
  if (level === undefined) return { rank: 2, text: `Thiếu ${nameOf(f.skill)}` };
  const need = [
    level < max ? `${nameOf(f.skill)} cấp ${level}/${max}` : null,
    passive ? null : `thiếu ${nameOf(f.passive)}`,
  ].filter((x) => x !== null);
  if (need.length === 0) return { rank: 0, text: "Đủ rồi, mở một rương là thành" };
  return { rank: passive || level === max ? 1 : 2, text: need.join(", ") };
}

/** Bảng khi tạm dừng: thần thông, bị động đang có và các công thức hợp kích, gần xong xếp trước. */
export function PauseLoadout({ own }: { own: Owned }) {
  const recipes = GAME_DATA.fusions
    .map((f) => ({ f, ...recipeStatus(f, own) }))
    .sort((a, b) => a.rank - b.rank);
  return (
    <>
      <section aria-label="Kỹ năng đang có" className="grid grid-cols-2 gap-1">
        {[...own.actives, ...own.passives].map((s) => {
          const def = defOf(s.id);
          return (
            <div key={s.id} className="flex min-w-0 items-center gap-1.5 leading-none">
              <SkillIcon skill={s.id} />
              <span className="min-w-0 text-lg leading-none">
                {nameOf(s.id)}
                <span className="block text-base text-muted">
                  Cấp {s.level}/{def ? maxLevelOf(def) : s.level}
                </span>
              </span>
            </div>
          );
        })}
      </section>
      <section aria-label="Công thức hợp kích">
        <h3 className="m-0 text-xl text-gold">Hợp kích</h3>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {recipes.map(({ f, rank, text }) => (
            <li
              key={f.id}
              className={`flex items-center gap-1 text-lg leading-none ${rank === 4 ? "opacity-60" : ""}`}
            >
              <SkillIcon skill={f.skill} label={nameOf(f.skill)} />
              <span className="text-muted">+</span>
              <SkillIcon skill={f.passive} label={nameOf(f.passive)} />
              <span className="min-w-0 flex-1 pl-1">
                {nameOf(f.result)}
                <span className={`block text-base ${rank === 0 ? "text-jade" : "text-muted"}`}>
                  {text}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
