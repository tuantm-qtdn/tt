import { GAME_DATA, type RecordsView, towerFloorNo, towerStage } from "@tt/shared";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../api/client.ts";
import { Card } from "../components/ui/Card.tsx";
import { CharacterIcon } from "../components/ui/SheetIcon.tsx";
import { MODES } from "./mode-text.ts";

/** 75 giây ra "1:15", 3725 ra "1:02:05". */
export function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}

const zoneName = (id: string) => GAME_DATA.zones.find((z) => z.id === id)?.name ?? id;
const modeName = (id: string) => MODES.find((m) => m.id === id)?.name ?? id;
const charName = (id: string) => GAME_DATA.characters.find((c) => c.id === id)?.name ?? id;
const vn = (n: number) => n.toLocaleString("vi-VN");

/** Màn Kỷ lục (mục 2.7): GET /records theo giới, chế độ, tu sĩ. */
export function KyLucPage() {
  const [rec, setRec] = useState<RecordsView | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<RecordsView>("GET", "/records")
      .then(setRec)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  return (
    <div className="flex flex-col gap-3 p-4">
      <h1 className="m-0 text-3xl text-gold">
        <Link to="/" className="text-muted no-underline" aria-label="Quay lại Động phủ">
          ‹{" "}
        </Link>
        Kỷ lục
      </h1>
      {error ? <Card className="text-lg text-[#f87171]">{error}</Card> : null}
      {!rec ? (
        error ? null : (
          <p className="m-0 text-lg text-muted">Đang tải…</p>
        )
      ) : (
        <>
          <Card className="grid grid-cols-2 gap-x-3 text-lg">
            <span className="text-muted">Số trận</span>
            <span className="text-right">{vn(rec.totals.runs)}</span>
            <span className="text-muted">Trận thắng</span>
            <span className="text-right">{vn(rec.totals.wins)}</span>
            <span className="text-muted">Yêu thú đã diệt</span>
            <span className="text-right">{vn(rec.totals.kills)}</span>
            <span className="text-muted">Tinh anh đã diệt</span>
            <span className="text-right">{vn(rec.totals.elitesKilled)}</span>
            <span className="text-muted">Lò đan đã luyện</span>
            <span className="text-right">{vn(rec.totals.crafts)}</span>
            <span className="text-muted">Thời gian chơi</span>
            <span className="text-right">{fmtDuration(rec.totals.playSec)}</span>
          </Card>

          <section aria-label="Theo giới" className="flex flex-col gap-2">
            <h2 className="m-0 text-xl text-muted">Theo giới</h2>
            {rec.zones.length === 0 ? (
              <p className="m-0 text-lg text-muted">Chưa có trận nào.</p>
            ) : (
              rec.zones.map((z) => (
                <Card key={`${z.zoneId}-${z.mode}`} className="flex flex-col text-lg">
                  <span>
                    <span className="text-gold">{zoneName(z.zoneId)}</span>{" "}
                    <span className="text-muted">· {modeName(z.mode)}</span>
                    {z.cleared ? (
                      <span className="text-jade">
                        {z.mode === "leo-thap" ? " · đã phá trọng" : " · đã phá đảo"}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-muted">
                    {z.mode === "leo-thap" && z.bestFloor
                      ? `Cao nhất tầng ${towerFloorNo(towerStage(GAME_DATA.zones, z.zoneId), z.bestFloor)} · `
                      : ""}
                    {z.bestTimeSec !== null
                      ? `${z.mode === "vo-tan" ? "Sống lâu nhất" : "Nhanh nhất"} ${fmtDuration(z.bestTimeSec)} · `
                      : ""}
                    Nhiều nhất {vn(z.bestKills)} yêu thú
                  </span>
                </Card>
              ))
            )}
          </section>

          <section aria-label="Theo tu sĩ" className="flex flex-col gap-2">
            <h2 className="m-0 text-xl text-muted">Theo tu sĩ</h2>
            {rec.characters.map((c) => (
              <Card key={c.characterId} className="flex items-center gap-3 text-lg">
                <CharacterIcon character={c.characterId} zoom={2} />
                <div className="min-w-0 flex-1">
                  <div className="text-gold">{charName(c.characterId)}</div>
                  <div className="text-base text-muted">
                    {vn(c.runs)} trận · thắng {vn(c.wins)} · cấp cao nhất {c.bestLevel} · nhiều nhất{" "}
                    {vn(c.bestKills)} yêu thú · lâu nhất {fmtDuration(c.longestSec)}
                  </div>
                </div>
              </Card>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
