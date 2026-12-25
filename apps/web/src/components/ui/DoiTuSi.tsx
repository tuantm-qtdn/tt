import { type CombatElement, elementMatchup, GAME_DATA } from "@tt/shared";
import { useLocation, useNavigate } from "react-router";
import type { Player } from "../../api/game.tsx";
import { selectCharacter, useSelectedCharacter } from "../../app/selected-character.ts";
import { combatElementOf, MATCHUP_CLASS, MATCHUP_MARK } from "./Affinity.tsx";
import { Modal } from "./Modal.tsx";
import { CharacterIcon, SmallIcon } from "./SheetIcon.tsx";

const MARK_LABEL = {
  counters: ", khắc hệ giới này",
  clash: ", khắc lẫn nhau với giới này",
  countered: ", bị giới này khắc",
} as const;

/** Đường tới màn Tu sĩ xem một người chưa mở khóa. */
export const peekPath = (id: string) => `/tu-si?xem=${id}`;

/**
 * Bảng đổi tu sĩ, mở từ thanh trên và màn Vào trận; chọn ở đây là đổi cho mọi màn. `against` là hệ
 * của giới sắp vào: người khắc hệ đó có dấu ▲, bị khắc có dấu ▼, khắc lẫn nhau có dấu ◆. Người chưa mở khóa thì bấm để tới
 * màn Tu sĩ xem điều kiện.
 */
export function DoiTuSi({
  player,
  open,
  onClose,
  against,
  onPick,
}: {
  player: Player;
  open: boolean;
  onClose: () => void;
  against?: CombatElement | undefined;
  /** Gọi thêm khi đổi sang một tu sĩ đã mở khóa. */
  onPick?: (id: string) => void;
}) {
  const id = useSelectedCharacter(player);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const pick = (to: string, unlocked: boolean) => {
    onClose();
    if (!unlocked) {
      void navigate(peekPath(to), { replace: pathname === "/tu-si" });
      return;
    }
    selectCharacter(to);
    onPick?.(to);
    if (pathname === "/tu-si" && search) void navigate("/tu-si", { replace: true });
  };
  return (
    <Modal open={open} title="Đổi tu sĩ" onClose={onClose}>
      <div role="group" aria-label="Chọn tu sĩ" className="grid grid-cols-5 gap-2">
        {GAME_DATA.characters.map((c) => {
          const unlocked = player.characters.some((x) => x.id === c.id && x.unlocked);
          const el = combatElementOf(c.id);
          const m = el && against ? elementMatchup(el, against) : "neutral";
          return (
            <button
              key={c.id}
              type="button"
              aria-label={`${c.name}${unlocked ? "" : ", chưa mở khóa"}${m === "neutral" ? "" : MARK_LABEL[m]}`}
              aria-pressed={c.id === id}
              onClick={() => pick(c.id, unlocked)}
              className={`px-frame relative flex h-[84px] min-w-0 flex-col items-center justify-center gap-1 text-base leading-none ${
                c.id === id ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel-2"
              } ${unlocked ? "" : "text-muted"}`}
            >
              <span className={unlocked ? "" : "brightness-[.35] grayscale"}>
                <CharacterIcon character={c.id} zoom={1.5} />
              </span>
              <span className="max-w-full truncate">{c.name}</span>
              {el ? (
                <span className="absolute left-0.5 top-0.5">
                  <SmallIcon icon={`he-${el}`} />
                </span>
              ) : null}
              {m === "neutral" ? null : (
                <span
                  aria-hidden
                  className={`absolute right-1 top-0 text-base leading-none ${MATCHUP_CLASS[m]}`}
                >
                  {MATCHUP_MARK[m]}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {against ? (
        <p className="m-0 mt-3 text-base text-muted">
          <span className="text-jade">▲</span> khắc giới này, <span className="text-gold">◆</span>{" "}
          khắc lẫn nhau, <span className="text-[#ff8f85]">▼</span> bị giới này khắc.
        </p>
      ) : null}
    </Modal>
  );
}
