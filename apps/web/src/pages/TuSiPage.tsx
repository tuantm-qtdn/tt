import {
  type Character,
  characterUnlock,
  GAME_DATA,
  masteryExpFor,
  masteryLevel,
  meridianPoints,
} from "@tt/shared";
import { useState } from "react";
import { Link } from "react-router";
import { api } from "../api/client.ts";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { CharacterIcon, SkillIcon } from "../components/ui/SheetIcon.tsx";
import { fmtStat } from "./HanhTrangPage.tsx";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Thông thạo cho giao diện: cấp, phần trăm tới cấp sau, điểm còn lại. */
export function masteryView(
  characterId: string,
  exp: number,
  opened: readonly string[],
): { level: number; progress: number; nextSec: number | null; points: number } {
  const level = masteryLevel(exp, GAME_DATA);
  const max = level >= GAME_DATA.masteryRules.maxLevel;
  const from = masteryExpFor(level, GAME_DATA);
  const to = masteryExpFor(level + 1, GAME_DATA);
  return {
    level,
    progress: max ? 1 : (exp - from) / (to - from),
    nextSec: max ? null : to - exp,
    points: meridianPoints(characterId, exp, opened, GAME_DATA),
  };
}

/** Màn Tu sĩ (mục 1.8b, 2.7): mở khóa, thần thông khởi đầu, thiên phú, thông thạo. */
export function TuSiPage() {
  const player = usePlayer();
  const { refresh } = useGame();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!player) return null;

  const unlock = (c: Character) => {
    setBusy(true);
    setMsg(null);
    api("POST", `/characters/${c.id}/unlock`)
      .then(async () => {
        await refresh();
        setMsg(`${c.name} đã nhập môn.`);
      })
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <div className="flex flex-col gap-3 p-4">
      <h1 className="m-0 text-3xl text-gold">Tu sĩ</h1>
      {msg ? <Card className="text-lg text-gold">{msg}</Card> : null}
      {GAME_DATA.characters.map((c) => (
        <CharacterCard key={c.id} c={c} player={player} busy={busy} onUnlock={() => unlock(c)} />
      ))}
    </div>
  );
}

function CharacterCard(props: {
  c: Character;
  player: Player;
  busy: boolean;
  onUnlock: () => void;
}) {
  const { c, player } = props;
  const row = player.characters.find((x) => x.id === c.id);
  const unlocked = row?.unlocked ?? false;
  const cond = characterUnlock(c, { realmLevel: player.realmLevel, ...player.records });
  const skill = GAME_DATA.activeSkills.find((s) => s.id === c.startSkill);
  const m = masteryView(c.id, row?.masteryExp ?? 0, row?.meridians ?? []);
  return (
    <Card className={`flex flex-col gap-2 text-lg ${unlocked ? "" : "opacity-80"}`}>
      <div className="flex items-center gap-3">
        <span className={unlocked ? "" : "brightness-50 grayscale"}>
          <CharacterIcon character={c.id} zoom={2} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-2xl text-gold">{c.name}</div>
          <div className="text-base text-muted">{c.desc}</div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {skill ? <SkillIcon skill={skill.id} /> : null}
        <span>
          <span className="text-muted">Thần thông: </span>
          {skill?.name ?? c.startSkill}
        </span>
      </div>
      <div>
        <span className="text-muted">Thiên phú: </span>
        {c.talentDesc}
      </div>
      {unlocked ? (
        <>
          <div className="flex items-baseline justify-between">
            <span>Thông thạo cấp {m.level}</span>
            <span className="text-base text-muted">
              {m.nextSec === null ? "Tối đa" : `còn ${Math.ceil(m.nextSec / 60)} phút chơi`}
            </span>
          </div>
          <ProgressBar value={m.progress} label={`Thông thạo ${c.name}`} />
          <DaoTamList characterId={c.id} done={row?.daoTam ?? []} />
          <Link
            to={`/tu-si/${c.id}/kinh-mach`}
            className="px-frame flex min-h-11 items-center justify-center bg-panel-2 text-xl text-text no-underline"
          >
            Kinh mạch đồ{m.points > 0 ? ` (${m.points} điểm chưa dùng)` : ""}
          </Link>
        </>
      ) : (
        <>
          <div>
            <span className="text-muted">Mở khóa: </span>
            {cond.text}
          </div>
          <Button variant="primary" disabled={props.busy || !cond.met} onClick={props.onUnlock}>
            {cond.met ? "Mở khóa" : "Chưa đủ điều kiện"}
          </Button>
        </>
      )}
    </Card>
  );
}

/** Đạo tâm (mục 1.8b): 5 thử thách riêng, đã xong thì có dấu và danh hiệu. */
function DaoTamList({ characterId, done }: { characterId: string; done: readonly string[] }) {
  const list = GAME_DATA.daoTam.filter((d) => d.characterId === characterId);
  const titles = list
    .filter((d) => done.includes(d.id) && d.reward.title)
    .map((d) => d.reward.title);
  return (
    <details className="px-frame bg-panel-2 p-2">
      <summary className="min-h-11 cursor-pointer content-center text-lg">
        Đạo tâm {list.filter((d) => done.includes(d.id)).length}/{list.length}
        {titles.length > 0 ? <span className="text-gold"> · {titles.join(", ")}</span> : null}
      </summary>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {list.map((d) => {
          const ok = done.includes(d.id);
          return (
            <li key={d.id} className={ok ? "text-jade" : ""}>
              {ok ? "✓ " : "○ "}
              <span className={ok ? "" : "text-gold"}>{d.name}</span>: {d.desc}
              <span className="block text-base text-muted">
                Thưởng {d.reward.insight} Ngộ đạo,{" "}
                {fmtStat(d.reward.stat.stat, d.reward.stat.value)}
                {d.reward.title ? `, danh hiệu "${d.reward.title}"` : ""}
              </span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
