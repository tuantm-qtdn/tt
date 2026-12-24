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
import { Link } from "react-router";
import { api } from "../api/client.ts";
import { useGame, usePlayer } from "../api/game.tsx";
import { useSelectedRow } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { ItemIcon } from "../components/ui/SheetIcon.tsx";

const PATH_COLOR = { cong: "text-[#ff8f85]", thu: "text-jade", duyen: "text-gold" } as const;
const nameOf = (id: string) => GAME_DATA.characters.find((c) => c.id === id)?.name ?? id;
const pathName = (s: DaoSeed) => DAO_PATHS.find((p) => p.id === s.path)?.name;

function SeedBody({ seed }: { seed: DaoSeed }) {
  return (
    <>
      <ItemIcon item={seed.icon} zoom={1.5} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-xl text-text">{seed.name}</span>
          <span className={`whitespace-nowrap text-base ${PATH_COLOR[seed.path]}`}>
            {pathName(seed)}
          </span>
        </span>
        <span className="text-lg leading-tight">{seed.desc}</span>
      </span>
    </>
  );
}

/** Lần chọn Đạo chủng còn nợ, cũ nhất trước; null khi đã chọn đủ. */
export const nextDaoChoice = (me: CharacterRow): DaoSeedGate | null =>
  pendingDaoSeeds(me.daoSeeds, me.realmLevel, GAME_DATA)[0] ?? null;

/** Vừa lên đại cảnh giới: phải chọn một trong ba Đạo chủng rồi mới đi tiếp. */
export function ChonDaoChung({ me, gate }: { me: CharacterRow; gate: DaoSeedGate }) {
  const { setState } = useGame();
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const left = pendingDaoSeeds(me.daoSeeds, me.realmLevel, GAME_DATA).length;

  const confirm = () => {
    setBusy(true);
    setError(null);
    api<GameState>("POST", "/cultivation/dao-seed", { characterId: me.id, seedId: picked })
      .then((s) => {
        setPicked(null);
        setState(s);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setBusy(false));
  };

  return (
    <div className="flex min-h-full flex-col gap-3 p-4">
      <h1 className="m-0 text-center text-3xl text-gold">Đạo chủng {gate.realm.majorName}</h1>
      <p className="m-0 text-center text-lg text-muted">
        {nameOf(me.id)} lên {gate.realm.majorName}, ngưng tụ được một Đạo chủng. Chọn một trong ba,
        chỉ có tác dụng với tu sĩ này. Chọn rồi không đổi lại được.
      </p>
      {left > 1 ? (
        <p className="m-0 text-center text-lg text-gold">
          Còn {left} lần chọn cho các cảnh giới đã qua
        </p>
      ) : null}
      <div role="radiogroup" aria-label="Đạo chủng" className="flex flex-col gap-3">
        {gate.seeds.map((s) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={s.id === picked}
            disabled={busy}
            onClick={() => setPicked(s.id)}
            className={`px-frame flex min-h-24 items-center gap-3 p-3 text-left ${
              s.id === picked ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel"
            }`}
          >
            <SeedBody seed={s} />
          </button>
        ))}
      </div>
      {error ? (
        <p role="alert" className="m-0 text-lg text-[#ff8f85]">
          {error}
        </p>
      ) : null}
      <Button
        variant="gold"
        className="min-h-13 text-2xl"
        disabled={busy || picked === null}
        onClick={confirm}
      >
        {picked ? "Ngưng tụ" : "Chọn một Đạo chủng"}
      </Button>
    </div>
  );
}

/** Xem lại Đạo chủng đã chọn và các lựa chọn sẽ mở ở cảnh giới sau. */
export function DaoChungPage() {
  const player = usePlayer();
  const me = useSelectedRow(player);
  if (!player) return null;
  const mine = activeDaoSeeds(me.daoSeeds, me.realmLevel, GAME_DATA);
  const gates = daoSeedGates(GAME_DATA);
  return (
    <div className="flex flex-col gap-3 p-4">
      <header className="flex items-baseline justify-between">
        <h1 className="m-0 text-3xl text-gold">
          <Link to="/" className="text-muted no-underline" aria-label="Quay lại Động phủ">
            ‹{" "}
          </Link>
          Đạo chủng
        </h1>
        <span className="text-lg text-muted">
          {mine.length}/{gates.length}
        </span>
      </header>
      <p className="m-0 text-lg text-muted">
        Đạo chủng của {nameOf(me.id)}. Mỗi lần lên đại cảnh giới, tu sĩ đó chọn một trong ba.
      </p>
      {gates.map((g) => {
        const chosen = mine.find((s) => s.major === g.realm.major);
        return (
          <Card key={g.realm.major} className="flex flex-col gap-2">
            <h2 className="m-0 text-2xl text-gold">{g.realm.majorName}</h2>
            {chosen ? (
              <div className="flex items-center gap-3">
                <SeedBody seed={chosen} />
              </div>
            ) : (
              <details>
                <summary className="min-h-11 cursor-pointer content-center text-lg text-muted">
                  Chưa mở. Xem trước ba lựa chọn
                </summary>
                <div className="flex flex-col gap-3 pt-1">
                  {g.seeds.map((s) => (
                    <div key={s.id} className="flex items-center gap-3">
                      <SeedBody seed={s} />
                    </div>
                  ))}
                </div>
              </details>
            )}
          </Card>
        );
      })}
    </div>
  );
}
