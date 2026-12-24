import type { SkillEffect } from "../../game/skill-info.ts";

/** Các trị số của một thần thông: "Số đạn 1 → 2". Mỗi dòng không gãy giữa nhãn và số. */
export function SkillLines({ effect }: { effect: SkillEffect }) {
  return (
    <span className="flex flex-wrap gap-x-3 text-base leading-tight">
      {effect.lines.map((l) => (
        <span key={l.label}>
          <span className="text-muted">{l.label}</span>{" "}
          {l.from === null ? null : <span>{l.from} → </span>}
          <span className="text-jade">{l.to}</span>
        </span>
      ))}
      {effect.rider ? <span className="text-gold">{effect.rider}</span> : null}
    </span>
  );
}
