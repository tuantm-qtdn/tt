import {
  activeDaoSeeds,
  type CharacterRow,
  DAO_PATHS,
  type DaoSeed,
  type DaoSeedGate,
  daoSeedGates,
  GAME_DATA,
  type GameState,
  pendingDaoSeeds,
} from "@tt/shared";
import { useState } from "react";
import { api } from "../api/client.ts";
import { useGame, usePlayer } from "../api/game.tsx";
import { useSelectedRow } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { PixelIcon } from "../components/ui/PixelIcon.tsx";
import { FullScreen } from "../components/ui/Screen.tsx";
import { ItemIcon } from "../components/ui/SheetIcon.tsx";

const PATH_COLOR = { cong: "text-[#ff8f85]", thu: "text-jade", duyen: "text-gold" } as const;
const nameOf = (id: string) => GAME_DATA.characters.find((c) => c.id === id)?.name ?? id;
const pathName = (s: DaoSeed) => DAO_PATHS.find((p) => p.id === s.path)?.name;

/** Lần chọn Đạo chủng còn nợ, cũ nhất trước; null khi đã chọn đủ. */
export const nextDaoChoice = (me: CharacterRow): DaoSeedGate | null =>
  pendingDaoSeeds(me.daoSeeds, me.realmLevel, GAME_DATA)[0] ?? null;

/**
 * Tám đại cảnh giới ở trên, ba Đạo chủng của cảnh giới đang xem ở dưới. `gate` là lần chọn còn nợ:
 * chỉ ở đó mới bấm chọn được, các cảnh giới khác để xem.
 */
function DaoChung({ me, gate }: { me: CharacterRow; gate: DaoSeedGate | null }) {
  const { setState } = useGame();
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const gates = daoSeedGates(GAME_DATA);
  const mine = activeDaoSeeds(me.daoSeeds, me.realmLevel, GAME_DATA);
  const chosenAt = (g: DaoSeedGate) => mine.find((s) => s.major === g.realm.major);
  // Mở ra thấy ngay lần chọn đang nợ, không thì cảnh giới sắp tới.
  const [major, setMajor] = useState(
    () => (gate ?? gates.find((g) => !chosenAt(g)) ?? gates.at(-1))?.realm.major,
  );
  const shown = gates.find((g) => g.realm.major === major);
  if (!shown) return null;
  const chosen = chosenAt(shown);
  const choosing = gate?.realm.major === major;
  const left = pendingDaoSeeds(me.daoSeeds, me.realmLevel, GAME_DATA).length;

  const confirm = () => {
    setBusy(true);
    setError(null);
    api<GameState>("POST", "/cultivation/dao-seed", { characterId: me.id, seedId: picked })
      .then(setState)
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : String(e));
        setBusy(false);
      });
  };

  return (
    <FullScreen className="gap-2 p-3 pb-[max(20px,env(safe-area-inset-bottom))] pad:gap-4">
      <p className="m-0 flex shrink-0 justify-center gap-4 text-lg leading-none">
        {DAO_PATHS.map((p) => (
          <span key={p.id} className={PATH_COLOR[p.id]}>
            {p.name} {mine.filter((s) => s.path === p.id).length}
          </span>
        ))}
      </p>
      <div role="group" aria-label="Đại cảnh giới" className="grid shrink-0 grid-cols-4 gap-2">
        {gates.map((g) => {
          const seed = chosenAt(g);
          const due = gate?.realm.major === g.realm.major;
          return (
            <button
              key={g.realm.major}
              type="button"
              aria-pressed={g.realm.major === major}
              onClick={() => setMajor(g.realm.major)}
              className={`px-frame relative flex h-[clamp(58px,9.4dvh,82px)] min-w-0 flex-col items-center justify-center gap-[clamp(2px,0.7dvh,6px)] whitespace-nowrap text-base leading-none ${
                g.realm.major === major ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel"
              } ${seed ? "text-gold" : due ? "text-jade" : "text-muted"}`}
            >
              {due ? <span aria-hidden className="mach-sang absolute inset-0" /> : null}
              {seed ? (
                <ItemIcon item={seed.icon} />
              ) : (
                <span className="grid size-8 place-items-center text-3xl leading-none">
                  {due ? "?" : <PixelIcon name="lock" size={20} />}
                </span>
              )}
              {g.realm.majorName}
            </button>
          );
        })}
      </div>
      <p className="m-0 shrink-0 text-center text-lg leading-none text-muted">
        {choosing
          ? "Chọn một, không đổi lại được"
          : chosen
            ? `${nameOf(me.id)} đã ngưng tụ ${mine.length}/${gates.length}`
            : `Xem trước, chọn được khi lên ${shown.realm.majorName}`}
      </p>
      <div
        role={choosing ? "radiogroup" : "group"}
        aria-label={`Đạo chủng ${shown.realm.majorName}`}
        className="grid min-h-0 flex-1 grid-rows-[repeat(3,auto)] gap-2 pad:max-h-[420px] pad:grid-cols-3 pad:grid-rows-1"
      >
        {shown.seeds.map((s) => (
          <SeedCard
            key={s.id}
            seed={s}
            on={s.id === (choosing ? picked : chosen?.id)}
            faded={chosen !== undefined && chosen.id !== s.id}
            onPick={choosing && !busy ? () => setPicked(s.id) : null}
          />
        ))}
      </div>
      {error ? (
        <p role="alert" className="m-0 shrink-0 text-lg leading-none text-[#ff8f85]">
          {error}
        </p>
      ) : null}
      {choosing ? (
        <Button
          variant="primary"
          className="min-h-15 shrink-0 text-2xl! leading-none"
          sub={picked === null ? undefined : "không đổi lại được"}
          disabled={busy || picked === null}
          onClick={confirm}
        >
          {picked === null
            ? "Chọn một Đạo chủng"
            : left > 1
              ? `Ngưng tụ (còn ${left})`
              : "Ngưng tụ"}
        </Button>
      ) : null}
    </FullScreen>
  );
}

function SeedCard({
  seed,
  on,
  faded,
  onPick,
}: {
  seed: DaoSeed;
  on: boolean;
  faded: boolean;
  /** null là chỉ để xem. */
  onPick: (() => void) | null;
}) {
  const look = `px-btn flex min-h-0 items-center gap-3 px-3 text-left text-text pad:flex-col pad:justify-center pad:gap-5 pad:px-5 ${
    on ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel"
  } ${faded ? "opacity-40" : ""}`;
  const body = (
    <>
      <ItemIcon item={seed.icon} zoom={1.5} />
      <span className="min-w-0 flex-1 pad:w-full pad:flex-none">
        <span className="flex items-baseline justify-between gap-2 text-xl leading-tight text-gold">
          {seed.name}
          <span className={`whitespace-nowrap text-base leading-none ${PATH_COLOR[seed.path]}`}>
            {pathName(seed)}
          </span>
        </span>
        <span className="block text-lg leading-[1.05] [@media(max-height:700px)]:text-base [@media(max-height:700px)]:leading-none">
          {seed.desc}
        </span>
      </span>
    </>
  );
  return onPick ? (
    <button type="button" role="radio" aria-checked={on} onClick={onPick} className={look}>
      {body}
    </button>
  ) : (
    <div className={look}>{body}</div>
  );
}

/** Vừa lên đại cảnh giới: phải chọn một trong ba Đạo chủng rồi mới đi tiếp. */
export const ChonDaoChung = ({ me, gate }: { me: CharacterRow; gate: DaoSeedGate }) => (
  <DaoChung key={`${me.id}-${gate.realm.major}`} me={me} gate={gate} />
);

/** Xem lại Đạo chủng đã chọn và các lựa chọn sẽ mở ở cảnh giới sau. */
export function DaoChungPage() {
  const player = usePlayer();
  const me = useSelectedRow(player);
  return player ? <DaoChung key={me.id} me={me} gate={null} /> : null;
}
