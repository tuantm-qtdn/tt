import {
  DIFFICULTIES,
  difficultyOf,
  difficultyUnlocked,
  GAME_DATA,
  modeRules,
  type RunMode,
} from "@tt/shared";
import type { usePlayer } from "../api/game.tsx";
import { PixelIcon } from "../components/ui/PixelIcon.tsx";
import { SmallIcon } from "../components/ui/SheetIcon.tsx";
import { modeName, rulesText } from "./mode-text.ts";

type Zones = NonNullable<ReturnType<typeof usePlayer>>["zones"];

const LEVELS: readonly RunMode[] = ["thuong", ...DIFFICULTIES.map((d) => d.mode)];
const vn = (n: number) => n.toLocaleString("vi-VN");

/** Bậc sẽ chơi thật ở giới này: bậc đang chọn nếu đã mở, không thì về Lịch luyện. */
export const playableLevel = (level: RunMode, zoneId: string, zones: Zones): RunMode =>
  difficultyUnlocked(level, zoneId, zones) ? level : "thuong";

/** Chọn bậc độ khó cho giới đang chọn. Bậc còn khóa vẫn bấm xem được, `value` là bậc đang xem. */
export function DoKhoPicker(props: {
  zones: Zones;
  zoneId: string;
  value: RunMode;
  onChange: (mode: RunMode) => void;
}) {
  const { zones, zoneId, value } = props;
  const open = (m: RunMode) => difficultyUnlocked(m, zoneId, zones);
  const cleared = (m: RunMode) =>
    zones.some((p) => p.zoneId === zoneId && p.mode === m && p.cleared);
  const def = difficultyOf(value);
  const before = LEVELS[LEVELS.indexOf(value) - 1];
  const tier = GAME_DATA.zones.find((z) => z.id === zoneId)?.tier ?? 1;
  return (
    <section aria-label="Độ khó" className="flex flex-col gap-1.5 pt-1">
      <div className="grid grid-cols-5 gap-1">
        {LEVELS.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={m === value}
            aria-label={`${modeName(m)}${!open(m) ? ", chưa mở" : cleared(m) ? ", đã phá đảo" : ""}`}
            onClick={() => props.onChange(m)}
            className={`px-frame flex h-13 min-w-0 flex-col items-center justify-center gap-1 text-base leading-none ${
              m === value ? "bg-on text-gold [--px-c:var(--color-gold)]" : "bg-panel-2"
            } ${open(m) ? "" : "text-muted"}`}
          >
            <span className="whitespace-nowrap tracking-tight">{modeName(m)}</span>
            <span className={`h-3 ${cleared(m) ? "text-jade" : "text-muted"}`}>
              {!open(m) ? (
                <PixelIcon name="lock" size={12} />
              ) : cleared(m) ? (
                <PixelIcon name="check" size={12} />
              ) : null}
            </span>
          </button>
        ))}
      </div>
      {def ? (
        <>
          <p className="m-0">{def.desc}</p>
          <p className="m-0 text-gold">{rulesText(modeRules(def.mode)).join(" · ")}</p>
          {cleared(def.mode) ? null : (
            <p className="m-0 text-jade">
              Phá đảo lần đầu: <SmallIcon icon="linh-thach" label="linh thạch" /> +
              {vn(def.firstClear.spiritStones * tier)} <SmallIcon icon="ngo-dao" label="Ngộ đạo" />{" "}
              +{vn(def.firstClear.insight * tier)}
            </p>
          )}
          {!open(def.mode) && before ? (
            <p className="m-0 flex items-center gap-2 text-muted">
              <PixelIcon name="lock" size={12} /> Phá đảo {modeName(before)} ở giới này để mở
            </p>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
