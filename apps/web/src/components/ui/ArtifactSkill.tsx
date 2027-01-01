import { ARTIFACT_POWER, GAME_DATA, maxLevelOf, QUALITIES, type QualityId } from "@tt/shared";
import { levelSpan, riderText, skillStyle } from "../../game/skill-info.ts";
import { ElementTag } from "./Affinity.tsx";
import { SkillIcon } from "./SheetIcon.tsx";

/** Chiêu riêng của pháp bảo trên thẻ món đồ: cách đánh, hiệu ứng kèm, trị số cấp 1 và cấp tối đa. */
export function ArtifactSkill({ id, quality }: { id: string; quality: QualityId }) {
  const skill = GAME_DATA.activeSkills.find((s) => s.id === id);
  if (!skill) return null;
  const rider = riderText(skill);
  return (
    <section
      aria-label={`Chiêu pháp bảo ${skill.name}`}
      className="px-inset flex flex-col gap-1.5 p-2 leading-tight"
    >
      <div className="flex items-center gap-2">
        <span className="shrink-0">
          <SkillIcon skill={skill.id} zoom={2} />
        </span>
        <span className="flex min-w-0 flex-col gap-1">
          <span className="text-xl leading-none text-gold">{skill.name}</span>
          <span className="text-base leading-none text-muted">
            <ElementTag id={skill.aspect ?? skill.element} /> · {skillStyle(skill)}
          </span>
        </span>
      </div>
      <p className="m-0">{skill.desc}</p>
      {rider ? <p className="m-0 text-gold">{rider}</p> : null}
      <table className="w-full border-collapse">
        <thead>
          <tr className="text-base text-muted">
            <th className="p-0 text-left font-normal">Trong trận</th>
            <th className="p-0 text-right font-normal">Cấp 1</th>
            <th className="p-0 text-right font-normal">Cấp {maxLevelOf(skill)}</th>
          </tr>
        </thead>
        <tbody>
          {levelSpan(skill, ARTIFACT_POWER[quality]).map((l) => (
            <tr key={l.label}>
              <th className="p-0 text-left font-normal text-muted">{l.label}</th>
              <td className="p-0 text-right">{l.from ?? "gốc"}</td>
              <td className="p-0 text-right text-jade">{l.to}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="m-0 flex flex-wrap gap-x-2.5 text-base">
        <span className="text-muted">Sát thương theo phẩm:</span>
        {QUALITIES.map((q) => (
          <span
            key={q.id}
            className={`whitespace-nowrap ${q.id === quality ? "" : "opacity-60"}`}
            style={{ color: q.color }}
          >
            {q.name.replace(" phẩm", "")}{" "}
            {ARTIFACT_POWER[q.id] === 0 ? "gốc" : `+${ARTIFACT_POWER[q.id]}%`}
          </span>
        ))}
      </p>
      <p className="m-0 text-base text-muted">
        Mặc món này thì chiêu dễ hiện ra khi lên cấp trong trận. Có ô Pháp bảo riêng, không hợp
        kích.
      </p>
    </section>
  );
}
