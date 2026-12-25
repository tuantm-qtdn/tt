import {
  ACHIEVEMENT_GROUPS,
  ACHIEVEMENTS,
  type Achievement,
  achievementTitle,
  type AchievementReward,
  type AchievementTier,
  type AchievementView,
  type ClaimAchievementsResult,
  claimableTiers,
  tierRewards,
  tiersReached,
  tierText,
} from "@tt/shared";
import { type ReactNode, useState } from "react";
import { useGame, usePlayer } from "../api/game.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Fx } from "../components/ui/Fx.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { PagedGrid } from "../components/ui/PagedGrid.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { Screen } from "../components/ui/Screen.tsx";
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
      className="pointer-events-none fixed inset-x-0 top-[18%] z-30 flex flex-col items-center"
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

interface Row {
  a: Achievement;
  view: AchievementView;
  /** Bậc đang hiện: cao nhất đã đạt nếu có thưởng chờ, không thì bậc đang theo đuổi. */
  at: number;
  tier: AchievementTier;
  /** Số bậc đã đạt mà chưa nhận thưởng. */
  ready: number;
  finished: boolean;
  reward: AchievementReward;
}

function rowOf(a: Achievement, view: AchievementView): Row[] {
  const reached = tiersReached(a, view.progress);
  const ready = Math.max(0, reached - view.claimed);
  const at = Math.min(ready > 0 ? reached - 1 : reached, a.tiers.length - 1);
  const tier = a.tiers[at];
  if (!tier) return [];
  const finished = ready === 0 && reached === a.tiers.length;
  const reward = ready > 0 ? tierRewards(a, view.claimed, reached) : tier.reward;
  return [{ a, view, at, tier, ready, finished, reward }];
}

/** Màn Thành tựu: tiến độ lấy từ GET /state, nhận thưởng qua POST /achievements/claim. */
export function ThanhTuuPage() {
  const player = usePlayer();
  const { act } = useGame();
  const [busy, setBusy] = useState(false);
  /** Đếm số lần nhận để hiệu ứng chạy lại từ đầu. */
  const [claims, setClaims] = useState(0);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);
  const [seen, setSeen] = useState<string | null>(null);
  // Mở ra thấy ngay nhóm đầu tiên có thưởng chờ.
  const [group, setGroup] = useState<string>(
    () =>
      ACHIEVEMENT_GROUPS.find(
        (g) =>
          claimableTiers(
            (player?.achievements ?? []).filter(
              (v) => ACHIEVEMENTS.find((a) => a.id === v.id)?.group === g.id,
            ),
          ) > 0,
      )?.id ?? ACHIEVEMENT_GROUPS[0].id,
  );
  if (!player) return null;

  const views = new Map(player.achievements.map((v) => [v.id, v]));
  const rows = ACHIEVEMENTS.flatMap((a) =>
    rowOf(a, views.get(a.id) ?? { id: a.id, progress: 0, claimed: 0 }),
  );
  const waiting = (group: string) =>
    rows.reduce((sum, r) => sum + (r.a.group === group ? r.ready : 0), 0);
  const ready = claimableTiers(player.achievements);
  const done = rows.reduce((sum, r) => sum + tiersReached(r.a, r.view.progress), 0);
  const detail = rows.find((r) => r.a.id === seen);

  const claim = (id?: string) => {
    setBusy(true);
    setMsg(null);
    act<ClaimAchievementsResult>("/achievements/claim", id ? { id } : {})
      .then((r) => {
        setClaims((n) => n + 1);
        setMsg({ text: `Đã nhận ${rewardText(r.reward)}.`, error: false });
      })
      .catch((e: unknown) =>
        setMsg({ text: e instanceof Error ? e.message : String(e), error: true }),
      )
      .finally(() => {
        setBusy(false);
        setSeen(null);
      });
  };

  return (
    <Screen>
      {claims > 0 ? <ClaimBurst key={claims} /> : null}
      <div role="group" aria-label="Nhóm thành tựu" className="grid shrink-0 grid-cols-3 gap-1.5">
        {ACHIEVEMENT_GROUPS.map((g) => {
          const n = waiting(g.id);
          return (
            <button
              key={g.id}
              type="button"
              aria-pressed={g.id === group}
              aria-label={n > 0 ? `${g.name}, ${n} mốc chờ nhận` : g.name}
              onClick={() => setGroup(g.id)}
              className={`px-frame relative h-11 whitespace-nowrap text-lg leading-none ${
                g.id === group ? "bg-on text-gold [--px-c:var(--color-gold)]" : "bg-panel text-text"
              }`}
            >
              {g.name}
              {n > 0 ? <Badge>{n}</Badge> : null}
            </button>
          );
        })}
      </div>
      <PagedGrid
        key={group}
        label="Thành tựu"
        list={rows.filter((r) => r.a.group === group)}
        cols={3}
        row={112}
        render={(r) => <Medal key={r.a.id} row={r} onClick={() => setSeen(r.a.id)} />}
      />
      <p
        role="status"
        className={`m-0 shrink-0 text-center text-lg leading-tight ${
          msg?.error ? "text-[#f87171]" : msg ? "text-gold" : "text-muted"
        }`}
      >
        {msg?.text ?? `Đã đạt ${done}/${TOTAL_TIERS} mốc`}
      </p>
      <Button
        variant="primary"
        className="min-h-13 shrink-0"
        disabled={busy || ready === 0}
        onClick={() => claim()}
      >
        {ready > 0 ? `Nhận tất cả (${ready})` : "Chưa có thưởng chờ nhận"}
      </Button>
      <Modal
        open={detail !== undefined}
        title={detail ? achievementTitle(detail.a, detail.at + 1) : ""}
        onClose={() => setSeen(null)}
      >
        {detail ? <Detail row={detail} busy={busy} onClaim={() => claim(detail.a.id)} /> : null}
      </Modal>
    </Screen>
  );
}

const Badge = ({ children }: { children: ReactNode }) => (
  <span
    aria-hidden
    className="absolute -right-1 -top-1 min-w-5 bg-cinnabar px-1 text-center text-base leading-5 text-[#fff4d6]"
  >
    {children}
  </span>
);

/** Một huy chương trong lưới; bấm để xem yêu cầu và phần thưởng. */
function Medal({ row, onClick }: { row: Row; onClick: () => void }) {
  const { a, ready, finished } = row;
  const title = achievementTitle(a, row.at + 1);
  return (
    <button
      type="button"
      aria-label={`${title}${ready > 0 ? ", có thưởng chờ nhận" : finished ? ", đã xong" : ""}`}
      aria-haspopup="dialog"
      onClick={onClick}
      className={`px-btn relative flex min-w-0 flex-col items-center justify-center gap-1.5 p-1.5 leading-none text-text ${
        ready > 0 ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel"
      }`}
    >
      <SmallIcon icon={a.icon} zoom={2} />
      <span
        className={`line-clamp-2 min-h-8 text-center text-base leading-none ${finished ? "text-jade" : ""}`}
      >
        {title}
      </span>
      <span className="w-full">
        <ProgressBar value={row.view.progress / row.tier.goal} label={`Tiến độ ${a.name}`} />
      </span>
      {ready > 0 ? <Badge>Nhận</Badge> : null}
    </button>
  );
}

function Detail({ row, busy, onClaim }: { row: Row; busy: boolean; onClaim: () => void }) {
  const { a, view, tier, ready } = row;
  return (
    <div className="flex flex-col gap-3 text-lg">
      <p className="m-0">{tierText(a, tier)}</p>
      {row.finished ? (
        <span className="text-jade">Đã nhận hết thưởng</span>
      ) : (
        <>
          <ProgressBar value={view.progress / tier.goal} label={`Tiến độ ${a.name}`} />
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <RewardView reward={row.reward} />
            {/* Mốc có mô tả riêng (cảnh giới, phẩm chất) thì con số không có nghĩa với người chơi. */}
            {tier.desc ? null : (
              <span className="text-muted">
                {vn(view.progress)}/{vn(tier.goal)}
              </span>
            )}
          </div>
          <Button variant="gold" disabled={busy || ready === 0} onClick={onClaim}>
            {ready > 0 ? "Nhận thưởng" : "Chưa đạt"}
          </Button>
        </>
      )}
    </div>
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
