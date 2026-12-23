import { type ActiveRun, GAME_DATA, REALMS } from "@tt/shared";
import { useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { api } from "../api/client.ts";
import { useGame, usePlayer } from "../api/game.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { CharacterIcon } from "../components/ui/SheetIcon.tsx";
import { clearRunLog } from "../game/run-store.ts";

/** Chọn giới và tu sĩ rồi bắt đầu trận (POST /runs). */
export function VaoTranPage() {
  const player = usePlayer();
  const { refresh } = useGame();
  const navigate = useNavigate();
  const zones = GAME_DATA.zones;
  const [zoneId, setZoneId] = useState(zones[0]?.id ?? "");
  const unlocked = player?.characters.filter((c) => c.unlocked) ?? [];
  const [characterId, setCharacterId] = useState(unlocked[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!player) return null;
  if (player.activeRun) return <Navigate to="/run" replace />;

  const start = () => {
    setBusy(true);
    setError(null);
    api<ActiveRun>("POST", "/runs", { zoneId, characterId })
      .then(async () => {
        await clearRunLog();
        await refresh();
        await navigate("/run");
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setBusy(false));
  };

  return (
    <div className="flex flex-col gap-4 p-5">
      <h1 className="m-0 text-3xl text-gold">Vào trận</h1>
      <section className="flex flex-col gap-2">
        <h2 className="m-0 text-xl text-muted">Giới</h2>
        {zones.map((z) => {
          const open = player.realmLevel >= z.unlockRealm;
          const progress = player.zones.find((p) => p.zoneId === z.id);
          return (
            <button
              key={z.id}
              type="button"
              disabled={!open}
              onClick={() => setZoneId(z.id)}
              className={`px-frame p-3 text-left text-xl disabled:opacity-50 ${
                z.id === zoneId ? "bg-panel-2 [--px-c:var(--color-jade)]" : "bg-panel"
              }`}
            >
              <span className="text-gold">{z.name}</span>{" "}
              <span className="text-muted">
                · {Math.round(z.durationSec / 60)} phút
                {open ? "" : ` · mở ở ${REALMS[z.unlockRealm]?.name}`}
                {progress?.cleared ? " · đã phá đảo" : ""}
              </span>
              {z.mechanicDesc ? (
                <span className="block text-lg text-muted">{z.mechanicDesc}</span>
              ) : null}
            </button>
          );
        })}
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="m-0 text-xl text-muted">Tu sĩ</h2>
        {unlocked.map((c) => {
          const def = GAME_DATA.characters.find((d) => d.id === c.id);
          if (!def) return null;
          const skill = GAME_DATA.activeSkills.find((s) => s.id === def.startSkill);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCharacterId(c.id)}
              className={`px-frame flex items-center gap-3 p-3 text-left text-lg ${
                c.id === characterId ? "bg-panel-2 [--px-c:var(--color-jade)]" : "bg-panel"
              }`}
            >
              <CharacterIcon character={def.id} zoom={2} />
              <span>
                <span className="text-xl text-gold">{def.name}</span>
                <span className="block text-muted">
                  {skill?.name} · {def.talentDesc}
                </span>
              </span>
            </button>
          );
        })}
      </section>
      {error ? <Card className="text-lg text-[#f87171]">{error}</Card> : null}
      <Button variant="primary" disabled={busy || !zoneId || !characterId} onClick={start}>
        Bắt đầu
      </Button>
    </div>
  );
}
