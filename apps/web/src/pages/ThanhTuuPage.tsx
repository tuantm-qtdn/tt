import {
  ACHIEVEMENT_GROUPS,
  ACHIEVEMENTS,
  type Achievement,
  achievementTitle,
  type AchievementReward,
  type AchievementView,
  type ClaimAchievementsResult,
  claimableTiers,
  tierRewards,
  tiersReached,
  tierText,
} from "@tt/shared";
import { useState } from "react";
import { Link } from "react-router";
import { api } from "../api/client.ts";
import { useGame, usePlayer } from "../api/game.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Fx } from "../components/ui/Fx.tsx";
import { Card } from "../components/ui/Card.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { SmallIcon } from "../components/ui/SheetIcon.tsx";
import { REWARD_KINDS, rewardText } from "./achievement-text.ts";

const vn = (n: number) => n.toLocaleString("vi-VN");
const TOTAL_TIERS = ACHIEVEMENTS.reduce((s, a) => s + a.tiers.length, 0);

/** Huy chương và linh thạch bay lên khi nhận thưởng. */
function ClaimBurst() {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-1/3 z-30 flex flex-col items-center"
    >
      {/* Cắt bảng đếm có sẵn trong hiệu ứng: số ở đó không phải số thật. */}
      <Fx name="coin-collect" zoom={2} style={{ clipPath: "inset(36px 0 0 0)" }} />
      <span className="relative block">
        <Fx name="achievement" zoom={2} onDone={() => setOpen(false)} />
        <span className="absolute left-[78px] top-1/2 -translate-y-1/2 whitespace-nowrap text-xl leading-none text-gold">
          Đã nhận thưởng
        </span>
      </span>
    </div>
  );
}

/** Màn Thành tựu: tiến độ lấy từ GET /state, nhận thưởng qua POST /achievements/claim. */
export function ThanhTuuPage() {
  const player = usePlayer();
  const { refresh } = useGame();
  const [busy, setBusy] = useState(false);
  /** Đếm số lần nhận để hiệu ứng chạy lại từ đầu. */
  const [claims, setClaims] = useState(0);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);
  if (!player) return null;

  const views = new Map(player.achievements.map((v) => [v.id, v]));
  const viewOf = (a: Achievement): AchievementView =>
    views.get(a.id) ?? { id: a.id, progress: 0, claimed: 0 };
  const ready = claimableTiers(player.achievements);
  const done = ACHIEVEMENTS.reduce((s, a) => s + tiersReached(a, viewOf(a).progress), 0);

  const claim = (id?: string) => {
    setBusy(true);
    setMsg(null);
    api<ClaimAchievementsResult>("POST", "/achievements/claim", id ? { id } : {})
      .then(async (r) => {
        await refresh();
        setClaims((n) => n + 1);
        setMsg({ text: `Đã nhận ${rewardText(r.reward)}.`, error: false });
      })
      .catch((e: unknown) =>
        setMsg({ text: e instanceof Error ? e.message : String(e), error: true }),
      )
      .finally(() => setBusy(false));
  };

  return (
    <div className="flex flex-col gap-3 p-4">
      {claims > 0 ? <ClaimBurst key={claims} /> : null}
      <header className="flex items-baseline justify-between">
        <h1 className="m-0 text-3xl text-gold">
          <Link to="/" className="text-muted no-underline" aria-label="Quay lại Động phủ">
            ‹{" "}
          </Link>
          Thành tựu
        </h1>
        <span className="text-lg text-muted">
          {done}/{TOTAL_TIERS} mốc
        </span>
      </header>
      {/* Dính trên đầu để thấy kết quả khi bấm nhận ở cuối danh sách. */}
      {ready > 0 || msg ? (
        <div className="sticky top-0 z-10 flex flex-col gap-2 bg-ink py-2">
          {ready > 0 ? (
            <Button variant="primary" disabled={busy} onClick={() => claim()}>
              Nhận tất cả ({ready})
            </Button>
          ) : null}
          {msg ? (
            <Card className={`text-lg ${msg.error ? "text-[#f87171]" : "text-gold"}`}>
              <span role="status">{msg.text}</span>
            </Card>
          ) : null}
        </div>
      ) : null}
      {ACHIEVEMENT_GROUPS.map((g) => (
        <section key={g.id} aria-label={g.name} className="flex flex-col gap-2">
          <h2 className="m-0 text-xl text-muted">{g.name}</h2>
          {ACHIEVEMENTS.filter((a) => a.group === g.id).map((a) => (
            <AchievementCard
              key={a.id}
              achievement={a}
              view={viewOf(a)}
              busy={busy}
              onClaim={() => claim(a.id)}
            />
          ))}
        </section>
      ))}
    </div>
  );
}

function AchievementCard(props: {
  achievement: Achievement;
  view: AchievementView;
  busy: boolean;
  onClaim: () => void;
}) {
  const { achievement: a, view } = props;
  const reached = tiersReached(a, view.progress);
  const ready = reached > view.claimed;
  // Có thưởng chờ thì hiện bậc cao nhất đã đạt, không thì bậc đang theo đuổi.
  const at = Math.min(ready ? reached - 1 : reached, a.tiers.length - 1);
  const tier = a.tiers[at];
  if (!tier) return null;
  const finished = !ready && reached === a.tiers.length;
  const reward = ready ? tierRewards(a, view.claimed, reached) : tier.reward;
  return (
    <Card className="flex flex-col gap-1 text-lg">
      <div className="flex items-center gap-3">
        <SmallIcon icon={a.icon} zoom={2} />
        <div className="min-w-0 flex-1">
          <div className={`text-xl ${finished ? "text-jade" : "text-gold"}`}>
            {achievementTitle(a, at + 1)}
          </div>
          <div className="text-muted">{tierText(a, tier)}</div>
        </div>
      </div>
      {finished ? (
        <span className="text-jade">Đã nhận hết thưởng</span>
      ) : (
        <>
          <ProgressBar value={view.progress / tier.goal} label={`Tiến độ ${a.name}`} />
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <RewardView reward={reward} />
            {/* Mốc có mô tả riêng (cảnh giới, phẩm chất) thì con số không có nghĩa với người chơi. */}
            {tier.desc ? null : (
              <span className="text-muted">
                {vn(view.progress)}/{vn(tier.goal)}
              </span>
            )}
          </div>
          {ready ? (
            <Button variant="gold" disabled={props.busy} onClick={props.onClaim}>
              Nhận thưởng
            </Button>
          ) : null}
        </>
      )}
    </Card>
  );
}

function RewardView({ reward }: { reward: AchievementReward }) {
  return (
    <span className="flex flex-wrap items-center gap-x-3">
      {REWARD_KINDS.map(({ code, name }) =>
        reward[code] ? (
          <span key={code} className="flex items-center gap-1">
            <SmallIcon icon={code} label={name} />
            {vn(reward[code])}
          </span>
        ) : null,
      )}
    </span>
  );
}
