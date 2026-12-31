import { GAME_DATA, makeCatalog, maxLevelOf, SINGLE_SLOTS, type SkillSlot } from "@tt/shared";
import { type PointerEvent, type ReactNode, useRef, useState } from "react";
import { SkillLines } from "../components/ui/SkillLines.tsx";
import { SkillIcon } from "../components/ui/SheetIcon.tsx";
import type { HudSnapshot } from "../game/bridge.ts";
import type { SkillEffect } from "../game/skill-info.ts";

const cat = makeCatalog(GAME_DATA);
const defOf = (id: string) => cat.actives.get(id) ?? cat.passives.get(id);

/** Chạm nhanh hơn chừng này và gần như không xê dịch thì là bấm vào ô, không phải kéo để đi. */
const TAP_MS = 300;
const TAP_PX = 10;

const iconAt = (root: ParentNode, x: number, y: number): string | null => {
  for (const el of root.querySelectorAll<HTMLElement>("[data-skill]")) {
    const r = el.getBoundingClientRect();
    if (x >= r.left - 2 && x <= r.right + 2 && y >= r.top - 2 && y <= r.bottom + 2)
      return el.dataset.skill ?? null;
  }
  return null;
};

/**
 * Bắt rê chuột và chạm vào ô thần thông ở khung ngoài của màn trận. Các ô không tự nhận chạm, vì chúng
 * nằm đúng chỗ ngón cái trái hay đặt để đi: chạm rồi kéo ở đó vẫn phải di chuyển được.
 */
export function useSkillPointer(onTap: (id: string) => void) {
  const [hover, setHover] = useState<string | null>(null);
  const down = useRef<{ id: number; x: number; y: number; at: number } | null>(null);
  return {
    hover,
    handlers: {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        down.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp };
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        if (e.pointerType !== "mouse") return;
        // Đang giữ chuột là đang đi, không hiện thông tin che màn.
        setHover(e.buttons === 0 ? iconAt(e.currentTarget, e.clientX, e.clientY) : null);
      },
      onPointerLeave: () => setHover(null),
      onPointerUp: (e: PointerEvent<HTMLElement>) => {
        const d = down.current;
        down.current = null;
        if (!d || d.id !== e.pointerId || e.timeStamp - d.at > TAP_MS) return;
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP_PX) return;
        const id = iconAt(e.currentTarget, e.clientX, e.clientY);
        if (id) onTap(id);
      },
    },
  };
}

/** Số cấp ở góc dưới phải hình thần thông; hình bọc ngoài phải là relative. */
export const LevelBadge = ({ level }: { level: number }) => (
  <span className="absolute -bottom-0.5 right-0 bg-black/80 px-0.5 text-base leading-[14px]">
    {level}
  </span>
);

/** Một ô thần thông: màn tối phủ từ trên xuống là phần hồi chiêu còn lại. */
export function SkillCell({
  id,
  level,
  cooldown = 0,
  small = false,
  hot = false,
}: {
  id: string;
  level: number;
  cooldown?: number;
  small?: boolean;
  hot?: boolean;
}) {
  return (
    <span
      className={`px-frame relative grid shrink-0 place-items-center bg-panel-2/90 ${small ? "size-[36px]" : "size-11"} ${hot ? "[--px-c:var(--color-gold)]" : ""}`}
    >
      <SkillIcon skill={id} label={`${defOf(id)?.name ?? id} cấp ${level}`} />
      {cooldown > 0 ? (
        <span
          aria-hidden
          className="absolute inset-x-0 top-0 bg-[rgba(5,8,14,.68)]"
          style={{ height: `${cooldown * 100}%` }}
        />
      ) : null}
      <LevelBadge level={level} />
    </span>
  );
}

const RULES = GAME_DATA.runRules;

/** Ô chưa có gì. */
const EmptyCell = () => (
  <span
    aria-hidden
    className="px-frame size-[36px] shrink-0 bg-panel-2/50 opacity-60 [--px-c:var(--color-muted)]"
  />
);

/** Một nhóm ô có tên ở trên. */
const Group = ({ name, children }: { name: string; children: ReactNode }) => (
  <span className="flex flex-col items-center gap-0.5">
    <span className="whitespace-nowrap text-sm leading-none text-muted">{name}</span>
    <span className="flex gap-[3px]">{children}</span>
  </span>
);

/** Đủ `max` ô: ô đã có trước, còn lại là ô trống. */
const filled = (cells: readonly ReactNode[], max: number): ReactNode[] => [
  ...cells,
  ...Array.from({ length: Math.max(0, max - cells.length) }, (_, i) => <EmptyCell key={i} />),
];

/**
 * Đáy màn: bốn ô mỗi ô một nguồn, năm ô công kích, dưới là năm ô bị động. Ô trống vẫn hiện để biết còn
 * nhận được gì; `shown` là ô đang rê chuột.
 */
export function OwnedSkills({
  hud,
  shown,
  effectOf,
}: {
  hud: Pick<HudSnapshot, "actives" | "slots" | "passives" | "cooldowns">;
  shown: string | null;
  effectOf: (id: string, level: number) => SkillEffect | undefined;
}) {
  const own = [...hud.actives, ...hud.passives].find((s) => s.id === shown);
  const cells = (slot: SkillSlot) =>
    hud.actives.flatMap((s, i) =>
      hud.slots[i] === slot
        ? [
            <span key={s.id} data-skill={s.id} className="flex">
              <SkillCell {...s} small cooldown={hud.cooldowns[i] ?? 0} hot={s.id === shown} />
            </span>,
          ]
        : [],
    );
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-1.5 bg-[linear-gradient(transparent,rgba(8,11,18,.8)_45%)] pb-[max(14px,env(safe-area-inset-bottom))] pt-8">
      {own ? <SkillCard {...own} effect={effectOf(own.id, own.level)} /> : null}
      <div className="flex items-end gap-[3px]">
        {SINGLE_SLOTS.map((x) => (
          <Group key={x.id} name={x.name}>
            {filled(cells(x.id), 1)}
          </Group>
        ))}
        <span className="ml-0.5">
          <Group name="Công kích">{filled(cells("cong-kich"), RULES.maxActiveSkills)}</Group>
        </span>
      </div>
      <Group name="Bị động">
        {filled(
          hud.passives.map((s) => (
            <span key={s.id} data-skill={s.id} className="flex">
              <SkillCell {...s} small hot={s.id === shown} />
            </span>
          )),
          RULES.maxPassiveSkills,
        )}
      </Group>
    </div>
  );
}

function SkillCard({
  id,
  level,
  effect,
}: {
  id: string;
  level: number;
  effect: SkillEffect | undefined;
}) {
  const def = defOf(id);
  if (!def) return null;
  return (
    <div
      role="status"
      className="px-frame mb-1 flex w-72 flex-col gap-0.5 bg-panel p-2 [--px-c:var(--color-gold)]"
    >
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-xl leading-tight text-gold">{def.name}</span>
        <span className="shrink-0 text-base text-muted">
          Cấp {level}/{maxLevelOf(def)}
        </span>
      </span>
      <span className="text-base text-muted">{effect?.style ?? "Bị động"}</span>
      <span className="text-lg leading-tight">{def.desc}</span>
      {effect ? <SkillLines effect={effect} /> : null}
    </div>
  );
}
