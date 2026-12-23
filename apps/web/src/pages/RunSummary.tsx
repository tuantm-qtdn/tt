import {
  computeRunRewards,
  GAME_DATA,
  makeCatalog,
  Rng,
  rewardSeed,
  type RunResult,
  validateRunResult,
} from "@tt/shared";
import { Link } from "react-router";
import { Button } from "../components/ui/Button.tsx";

const TITLE = { victory: "Phá đảo", dead: "Tử trận", retreat: "Rút lui" } as const;
const cat = makeCatalog(GAME_DATA);

const fmtTime = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * Màn tổng kết tạm (T09): kết quả trận và phần thưởng tính thử bằng đúng hàm server sẽ dùng.
 * Chưa lưu gì; T13 nối với POST /runs/:id/finish và hiện thưởng server trả.
 */
export function RunSummary({
  result,
  zoneId,
  characterId,
  seed,
  onRestart,
}: {
  result: RunResult;
  zoneId: string;
  characterId: string;
  seed: string;
  onRestart: () => void;
}) {
  const zone = GAME_DATA.zones.find((z) => z.id === zoneId);
  const check = validateRunResult(result, { zoneId, characterId }, cat);
  // Linh căn và bonus giả định (Tam linh căn, không bonus) cho tới khi có hồ sơ người chơi.
  const rewards =
    zone && check.ok
      ? computeRunRewards(Rng.fromSeed(rewardSeed(seed)), result, {
          zone,
          spiritRootElements: 3,
          cultivationBonus: 0,
        })
      : null;
  const skills = result.finalSkills.map((s) => {
    const def = cat.actives.get(s.id) ?? cat.passives.get(s.id);
    return { ...s, name: def?.name ?? s.id, dmg: result.damageBySkill[s.id] ?? null };
  });
  const top = Object.entries(result.damageBySkill).sort((a, b) => b[1] - a[1]);
  const total = top.reduce((sum, [, v]) => sum + v, 0) || 1;

  return (
    <div className="absolute inset-0 overflow-y-auto bg-black/80 p-4">
      <div className="px-frame flex flex-col gap-3 bg-panel p-4">
        <h2 className={`m-0 text-4xl ${result.status === "victory" ? "text-gold" : "text-text"}`}>
          {TITLE[result.status]}
        </h2>
        <dl className="m-0 grid grid-cols-2 gap-x-3 text-xl">
          <dt className="text-muted">Thời gian</dt>
          <dd className="m-0 text-right">{fmtTime(result.survivedSec)}</dd>
          <dt className="text-muted">Yêu thú</dt>
          <dd className="m-0 text-right">{result.kills}</dd>
          <dt className="text-muted">Tinh anh</dt>
          <dd className="m-0 text-right">{result.elitesKilled}</dd>
          <dt className="text-muted">Boss</dt>
          <dd className="m-0 text-right">{result.bossKilled ? "Đã hạ" : "Chưa"}</dd>
          <dt className="text-muted">Rương</dt>
          <dd className="m-0 text-right">{result.chestsOpened}</dd>
          <dt className="text-muted">Cấp trong trận</dt>
          <dd className="m-0 text-right">{result.level}</dd>
        </dl>

        {rewards ? (
          <section>
            <h3 className="m-0 text-xl text-muted">Phần thưởng (tính thử, chưa lưu)</h3>
            <p className="m-0 text-xl">
              Tu vi <span className="text-jade">+{rewards.cultivationExp}</span> · Linh thạch{" "}
              <span className="text-gold">+{rewards.spiritStones}</span> · Ngộ đạo +
              {rewards.insight}
            </p>
          </section>
        ) : null}
        {!check.ok ? (
          <p className="m-0 text-lg text-[#f87171]">
            Kết quả không hợp lệ: {check.issues.join("; ")}
          </p>
        ) : null}

        <section>
          <h3 className="m-0 text-xl text-muted">Sát thương</h3>
          {top.map(([id, v]) => (
            <div key={id} className="flex justify-between text-lg">
              <span>{cat.actives.get(id)?.name ?? id}</span>
              <span className="text-muted">{Math.round((v / total) * 100)}%</span>
            </div>
          ))}
        </section>
        <p className="m-0 text-lg text-muted">
          {skills.map((s) => `${s.name} ${s.level}`).join(" · ")}
        </p>

        <Button variant="primary" onClick={onRestart}>
          Đánh lại
        </Button>
        <Link to="/" className="contents">
          <Button className="w-full">Về động phủ</Button>
        </Link>
      </div>
    </div>
  );
}
