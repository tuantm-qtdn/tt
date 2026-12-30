import {
  ACHIEVEMENT_GROUPS,
  ACHIEVEMENTS,
  type Achievement,
  achievementTitle,
  type AchievementGroup,
  type AchievementReward,
  type AchievementTier,
  type AchievementView,
  type ClaimAchievementsResult,
  claimableTiers,
  tierRewards,
  tiersReached,
  tierText,
} from "@tt/shared";
import { useState } from "react";
import { useGame, usePlayer } from "../api/game.tsx";
import { shortNumber } from "../app/short-number.ts";
import { Button } from "../components/ui/Button.tsx";
import { Fx } from "../components/ui/Fx.tsx";
import { Ribbon, Section, SubScreen } from "../components/ui/Kit.tsx";
import { FullModal } from "../components/ui/Modal.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { SmallIcon } from "../components/ui/SheetIcon.tsx";
import { TabRow } from "../components/ui/TabRow.tsx";
import { REWARD_KINDS } from "./achievement-text.ts";

const vn = (n: number) => n.toLocaleString("vi-VN");
const TOTAL_TIERS = ACHIEVEMENTS.reduce((s, a) => s + a.tiers.length, 0);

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
  const [got, setGot] = useState<AchievementReward | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Mở ra thấy ngay nhóm đầu tiên có thưởng chờ.
  const [group, setGroup] = useState<AchievementGroup>(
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

  const claim = (id?: string) => {
    setBusy(true);
    setError(null);
    act<ClaimAchievementsResult>("/achievements/claim", id ? { id } : {})
      .then((r) => setGot(r.reward))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setBusy(false));
  };

  const shown = rows
    .filter((r) => r.a.group === group)
    .sort(
      (x, y) =>
        Number(y.ready > 0) - Number(x.ready > 0) || Number(x.finished) - Number(y.finished),
    );
  return (
    <SubScreen
      className="overflow-hidden"
      footer={
        <>
          {error ? (
            <p role="alert" className="m-0 text-lg leading-tight text-[#ff8f85]">
              {error}
            </p>
          ) : null}
          <Button
            variant="primary"
            className="min-h-15 text-2xl!"
            disabled={busy || ready === 0}
            sub={ready > 0 ? undefined : "chưa có mốc nào chờ nhận"}
            onClick={() => claim()}
          >
            {ready > 0 ? `Nhận cả ${ready}` : "Nhận thưởng"}
          </Button>
        </>
      }
    >
      <TabRow
        label="Nhóm thành tựu"
        tabs={ACHIEVEMENT_GROUPS.map((g) => ({ ...g, waiting: waiting(g.id) }))}
        value={group}
        onChange={setGroup}
      />
      <Section title="Đã đạt">
        <span className="text-base text-muted">
          {done}/{TOTAL_TIERS} mốc
        </span>
      </Section>
      <div
        key={group}
        className="-mx-2.5 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-2.5 pb-1 pad:grid pad:auto-rows-max pad:grid-cols-2"
      >
        {shown.map((r) => (
          <Line key={r.a.id} row={r} busy={busy} onClaim={() => claim(r.a.id)} />
        ))}
      </div>
      <FullModal
        open={got !== null}
        title="Nhận thưởng thành tựu"
        onClose={() => setGot(null)}
        footer={
          <Button variant="primary" className="min-h-15 text-2xl!" onClick={() => setGot(null)}>
            Nhận
          </Button>
        }
      >
        {got ? (
          <div className="my-auto flex flex-col items-center gap-6">
            <div className="w-full">
              <Ribbon>Nhận thưởng</Ribbon>
            </div>
            {/* Cắt bảng đếm có sẵn trong hiệu ứng: số ở đó không phải số thật. */}
            <Fx name="coin-collect" zoom={2} style={{ clipPath: "inset(36px 0 0 0)" }} />
            <span className="relative block">
              <Fx name="achievement" zoom={2} />
              <span className="absolute left-[78px] top-1/2 -translate-y-1/2 whitespace-nowrap text-xl leading-none text-gold">
                Đã nhận thưởng
              </span>
            </span>
            <div className="flex flex-wrap justify-center gap-3">
              {REWARD_KINDS.map(({ code, name }) =>
                got[code] ? (
                  <div
                    key={code}
                    className="px-frame grid w-28 justify-items-center gap-1.5 bg-panel p-3 [--px-c:var(--color-gold)]"
                  >
                    <SmallIcon icon={code} zoom={2} />
                    <span className="text-2xl leading-none text-gold">+{vn(got[code])}</span>
                    <span className="text-base leading-none text-muted">{name}</span>
                  </div>
                ) : null,
              )}
            </div>
          </div>
        ) : null}
      </FullModal>
    </SubScreen>
  );
}

/** Một thành tựu: yêu cầu, tiến độ, thưởng; có thưởng chờ thì viền vàng và nút Nhận. */
function Line({ row, busy, onClaim }: { row: Row; busy: boolean; onClaim: () => void }) {
  const { a, view, tier, ready, finished } = row;
  return (
    <section
      aria-label={achievementTitle(a, row.at + 1)}
      className={`px-frame flex shrink-0 items-center gap-3 p-2.5 ${
        ready > 0 ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel"
      } ${finished ? "opacity-70" : ""}`}
    >
      <span className="grid w-10 shrink-0 place-items-center">
        <SmallIcon icon={a.icon} zoom={2} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1 text-base leading-tight">
        <h2 className="m-0 text-xl font-normal leading-none text-gold">
          {achievementTitle(a, row.at + 1)}
        </h2>
        <p className="m-0">{tierText(a, tier)}</p>
        {finished ? (
          <span className="text-jade">Đã nhận hết thưởng</span>
        ) : (
          <>
            <ProgressBar value={view.progress / tier.goal} label={`Tiến độ ${a.name}`} />
            <span className="flex flex-wrap justify-between gap-x-2">
              <RewardView reward={row.reward} />
              {/* Mốc có mô tả riêng (cảnh giới, phẩm chất) thì con số không có nghĩa. */}
              {tier.desc ? null : (
                <span className="text-muted">
                  {shortNumber(view.progress)}/{shortNumber(tier.goal)}
                </span>
              )}
            </span>
          </>
        )}
      </div>
      {ready > 0 ? (
        <Button
          variant="primary"
          className="min-h-12 shrink-0 px-3!"
          disabled={busy}
          onClick={onClaim}
        >
          Nhận
        </Button>
      ) : null}
    </section>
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
