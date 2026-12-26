import {
  beastRealm,
  DIFFICULTIES,
  difficultyOf,
  difficultyUnlocked,
  GAME_DATA,
  modeRules,
  type RunMode,
  zoneBefore,
} from "@tt/shared";
import { useState } from "react";
import type { usePlayer } from "../api/game.tsx";
import { Arrow } from "../components/ui/Arrow.tsx";
import { BeastRealm } from "../components/ui/BeastRealm.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { PixelIcon } from "../components/ui/PixelIcon.tsx";
import { SmallIcon } from "../components/ui/SheetIcon.tsx";
import { modeName, rulesText } from "./mode-text.ts";

type Zones = NonNullable<ReturnType<typeof usePlayer>>["zones"];

const LEVELS: readonly RunMode[] = ["thuong", ...DIFFICULTIES.map((d) => d.mode)];
const vn = (n: number) => n.toLocaleString("vi-VN");

/** Bậc sẽ chơi thật ở giới này: bậc đang chọn, chưa mở thì bậc cao nhất đã mở bên dưới nó. */
export const playableLevel = (level: RunMode, zoneId: string, zones: Zones): RunMode =>
  LEVELS.slice(0, LEVELS.indexOf(level) + 1).findLast((m) =>
    difficultyUnlocked(m, zoneId, zones),
  ) ?? "thuong";

/** Việc phải làm để mở một bậc ở giới này; null là đã mở. */
export function levelLock(level: RunMode, zoneId: string, zones: Zones): string | null {
  if (difficultyUnlocked(level, zoneId, zones)) return null;
  const before = LEVELS[LEVELS.indexOf(level) - 1];
  return before ? `Phá đảo ${modeName(before)} ở giới này để mở` : null;
}

/**
 * Chọn bậc độ khó cho giới đang chọn bằng ‹ ›. Bậc còn khóa vẫn xem được, `value` là bậc đang xem;
 * bấm vào tên bậc để đọc quy tắc và thưởng.
 */
export function DoKhoPicker(props: {
  zones: Zones;
  zoneId: string;
  value: RunMode;
  onChange: (mode: RunMode) => void;
}) {
  const { zones, zoneId, value } = props;
  const [open, setOpen] = useState(false);
  const at = LEVELS.indexOf(value);
  const lock = levelLock(value, zoneId, zones);
  const cleared = (m: RunMode) =>
    zones.some((p) => p.zoneId === zoneId && p.mode === m && p.cleared);
  const def = difficultyOf(value);
  const prev = zoneBefore(zoneId);
  const tier = GAME_DATA.zones.find((z) => z.id === zoneId)?.tier ?? 1;
  const go = (step: number) => {
    const to = LEVELS[at + step];
    if (to) props.onChange(to);
  };
  return (
    <section aria-label="Độ khó" className="flex shrink-0 items-center gap-1.5">
      <Arrow dir={-1} label="Dễ hơn" disabled={at <= 0} onClick={() => go(-1)} />
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`Độ khó ${modeName(value)}${lock ? ", chưa mở" : cleared(value) ? ", đã phá đảo" : ""}, bấm để xem chi tiết`}
        onClick={() => setOpen(true)}
        className={`px-btn flex h-11 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap bg-panel text-xl leading-none ${lock ? "text-muted" : "text-gold"}`}
      >
        {lock ? <PixelIcon name="lock" size={16} /> : null}
        {modeName(value)}
        <span aria-hidden className="flex gap-1">
          {LEVELS.map((m, i) => (
            <span
              key={m}
              className={`size-2 ${cleared(m) ? "bg-jade" : i <= at ? "bg-cinnabar" : "bg-line"}`}
            />
          ))}
        </span>
      </button>
      <Arrow dir={1} label="Khó hơn" disabled={at >= LEVELS.length - 1} onClick={() => go(1)} />
      <Modal open={open} title={`Độ khó: ${modeName(value)}`} onClose={() => setOpen(false)}>
        <div className="flex flex-col gap-2 text-lg leading-tight">
          {lock ? (
            <p className="m-0 flex items-center gap-2 text-muted">
              <PixelIcon name="lock" size={12} /> {lock}
              {prev ? `, hoặc phá đảo ${modeName(value)} ở ${prev.name}` : null}
            </p>
          ) : cleared(value) ? (
            <p className="m-0 text-jade">Đã phá đảo bậc này.</p>
          ) : null}
          {def ? (
            <>
              <p className="m-0">{def.desc}</p>
              <p className="m-0 text-gold">{rulesText(modeRules(def.mode)).join(" · ")}</p>
              {cleared(def.mode) ? null : (
                <p className="m-0 text-jade">
                  Phá đảo lần đầu: <SmallIcon icon="linh-thach" label="linh thạch" /> +
                  {vn(def.firstClear.spiritStones * tier)}{" "}
                  <SmallIcon icon="ngo-dao" label="Ngộ đạo" /> +{vn(def.firstClear.insight * tier)}
                </p>
              )}
            </>
          ) : (
            <p className="m-0">
              Bậc gốc của giới. Phá đảo để mở bậc khó hơn ở đây và mở giới kế tiếp.
            </p>
          )}
          <p className="m-0">
            Boss: <BeastRealm realm={beastRealm(zoneId, value, "boss")} />, tinh anh:{" "}
            <BeastRealm realm={beastRealm(zoneId, value, "elite")} />, yêu thú:{" "}
            <BeastRealm realm={beastRealm(zoneId, value, "normal")} />.
          </p>
          <p className="m-0 text-base text-muted">
            Ô xanh là bậc đã phá đảo, ô đỏ là bậc đang chọn và các bậc dưới nó.
          </p>
        </div>
      </Modal>
    </section>
  );
}
