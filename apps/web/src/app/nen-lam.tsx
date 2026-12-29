import { claimableTiers, type ItemView, type SheetSource } from "@tt/shared";
import type { ReactNode } from "react";
import type { Player } from "../api/game.tsx";
import { sourceIcon, upgradesFor } from "../components/ui/LucChien.tsx";
import { ItemIcon } from "../components/ui/SheetIcon.tsx";

export interface Todo {
  readonly key: string;
  readonly icon: ReactNode;
  readonly name: string;
  readonly note: string;
  readonly to: string;
}

const NAME: Partial<Record<SheetSource, string>> = {
  gear: "Mặc đồ tốt hơn",
  techniques: "Nâng công pháp",
  meridians: "Đả thông kinh mạch",
  meta: "Nâng Linh mạch",
  pets: "Chăm linh sủng",
};

/** Mọi việc làm được ngay của tu sĩ đang chọn, việc giúp mạnh lên nhiều đứng trước. */
export function todosFor(player: Player, id: string, items: readonly ItemView[]): Todo[] {
  const out: Todo[] = upgradesFor(player, id, items).map((u) => ({
    key: u.source + u.to,
    icon: sourceIcon(u.source),
    name: NAME[u.source] ?? u.text,
    note: NAME[u.source] ? u.text : "sẵn sàng lên đại cảnh giới",
    to: u.to,
  }));
  const tiers = claimableTiers(player.achievements);
  if (tiers > 0)
    out.push({
      key: "thanh-tuu",
      icon: <ItemIcon item="kim-chung" />,
      name: "Nhận thưởng thành tựu",
      note: `${tiers} mốc đã xong`,
      to: "/them/thanh-tuu",
    });
  if (player.zones.length === 0 && !player.activeRun)
    out.unshift({
      key: "huong-dan",
      icon: <ItemIcon item="dan-phuong" />,
      name: "Xem hướng dẫn",
      note: "ba việc đầu tiên nên làm",
      to: "/huong-dan",
    });
  return out;
}
