import { GAME_DATA, meridianPoints, REALMS } from "@tt/shared";
import { Link } from "react-router";
import type { Player } from "../api/game.tsx";
import { CharacterIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import { useSelectedRow } from "./selected-character.ts";

const CURRENCIES = [
  ["linh-thach", "Linh thạch"],
  ["tinh-thiet", "Tinh thiết"],
] as const;

/** Số gọn cho thanh trên: 9.999, 12,4K, 3,1M. Làm tròn xuống để không hiện nhiều hơn số đang có. */
export function shortNumber(n: number): string {
  const cut = (v: number) => (Math.floor(v * 10) / 10).toLocaleString("vi-VN");
  if (n >= 1e6) return `${cut(n / 1e6)}M`;
  if (n >= 1e4) return `${cut(n / 1e3)}K`;
  return Math.floor(n).toLocaleString("vi-VN");
}

/** Có tu sĩ nào còn điểm kinh mạch chưa dùng. */
export const hasMeridianPoints = (player: Player): boolean =>
  player.characters.some(
    (c) => c.unlocked && meridianPoints(c.id, c.masteryExp, c.meridians, GAME_DATA) > 0,
  );

/** Thanh trên mọi màn. Ngộ đạo chỉ tiêu ở Công pháp nên hiện ở đó, chừa chỗ cho tên cảnh giới. */
export function TopBar({ player }: { player: Player }) {
  const me = useSelectedRow(player);
  return (
    <header className="flex shrink-0 items-center gap-2 bg-bar px-3 pb-2 pt-[max(8px,env(safe-area-inset-top))] shadow-[inset_0_-2px_var(--color-line)]">
      <Link
        to="/tu-si"
        aria-label="Xem tu sĩ và chỉ số"
        className="px-frame grid size-10 shrink-0 place-items-center overflow-hidden bg-panel-2 [--px-c:var(--color-gold)]"
      >
        <CharacterIcon character={me.id} />
      </Link>
      <div className="min-w-0 flex-1 leading-none">
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-xl leading-none text-gold">
            {player.name}
          </span>
          {CURRENCIES.map(([code, name]) => {
            const n = player.currencies[code] ?? 0;
            return (
              <span
                key={code}
                title={`${name}: ${n.toLocaleString("vi-VN")}`}
                className="px-inset flex h-7 shrink-0 items-center gap-1 px-1 text-lg"
              >
                <SmallIcon icon={code} label={name} />
                {shortNumber(n)}
              </span>
            );
          })}
        </div>
        {/* Dòng riêng hết bề ngang, để tên cảnh giới dài không bị cắt trên máy hẹp. */}
        <div className="truncate text-base leading-none text-muted">
          {REALMS[me.realmLevel]?.name}
        </div>
      </div>
    </header>
  );
}
